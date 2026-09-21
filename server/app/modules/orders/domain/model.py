"""orders 领域模型: 单纯的核心建模 —— 实体 + 不变量 + 状态流转, 不做聚合根 / 事件 / CQRS。

**为什么实体直接是 SQLAlchemy 声明式模型**(而不是纯 dataclass + 命令式映射):
字段只声明一次, 新增字段改一处; 快速迭代优先。代价是领域层 import 了 SQLAlchemy 的
``Mapped / mapped_column``, 但业务规则仍全部在实体方法里, 不依赖 session。

规则都在这里守: 应用层只编排, 不重复判断。
"""

from collections.abc import Iterable
from enum import StrEnum

from sqlalchemy import Enum, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.modules.orders.domain.exceptions import EmptyOrderError, InvalidLineError, OrderStateError
from app.platform.db import Base, TimestampMixin

CUSTOMER_NAME_MAX_LENGTH = 100
SKU_MAX_LENGTH = 64


class OrderStatus(StrEnum):
    DRAFT = "draft"
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"


class OrderLine(Base):
    """订单明细行: 生命周期随 Order(级联删除), 不单独暴露接口。"""

    __tablename__ = "order_lines"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    sku: Mapped[str] = mapped_column(String(SKU_MAX_LENGTH))
    quantity: Mapped[int]
    unit_price_cents: Mapped[int]

    @property
    def subtotal_cents(self) -> int:
        return self.quantity * self.unit_price_cents


class Order(Base, TimestampMixin):
    """订单: 对明细行的修改都经过它的方法, 以保证不变量。"""

    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_name: Mapped[str] = mapped_column(String(CUSTOMER_NAME_MAX_LENGTH), index=True)
    status: Mapped[OrderStatus] = mapped_column(
        Enum(OrderStatus, native_enum=False, length=20), default=OrderStatus.DRAFT
    )
    # selectin: 异步会话禁止隐式懒加载, 读 Order 时顺带一次查询把行带出来
    lines: Mapped[list[OrderLine]] = relationship(cascade="all, delete-orphan", lazy="selectin", order_by=OrderLine.id)

    # ---- 工厂 ----
    @classmethod
    def place(cls, customer_name: str, lines: Iterable[tuple[str, int, int]] = ()) -> "Order":
        """下单(草稿态)。lines 元素为 (sku, quantity, unit_price_cents)。"""
        order = cls(customer_name=customer_name, status=OrderStatus.DRAFT, lines=[])
        for sku, quantity, unit_price_cents in lines:
            order.add_line(sku, quantity, unit_price_cents)
        return order

    # ---- 查询 ----
    @property
    def total_cents(self) -> int:
        return sum(line.subtotal_cents for line in self.lines)

    # ---- 行为(状态流转与不变量都在这里) ----
    def add_line(self, sku: str, quantity: int, unit_price_cents: int) -> OrderLine:
        self._ensure_draft("add line")
        if quantity < 1:
            raise InvalidLineError(f"quantity must be >= 1, got {quantity}")
        if unit_price_cents < 0:
            raise InvalidLineError(f"unit_price_cents must be >= 0, got {unit_price_cents}")
        line = OrderLine(sku=sku, quantity=quantity, unit_price_cents=unit_price_cents)
        self.lines.append(line)
        return line

    def rename_customer(self, customer_name: str) -> None:
        if self.status is OrderStatus.CANCELLED:
            raise OrderStateError("cancelled order cannot be modified")
        self.customer_name = customer_name

    def confirm(self) -> None:
        self._ensure_draft("confirm")
        if not self.lines:
            raise EmptyOrderError("order has no lines")
        self.status = OrderStatus.CONFIRMED

    def cancel(self) -> None:
        if self.status is OrderStatus.CANCELLED:
            raise OrderStateError("order already cancelled")
        self.status = OrderStatus.CANCELLED

    def _ensure_draft(self, action: str) -> None:
        if self.status is not OrderStatus.DRAFT:
            raise OrderStateError(f"cannot {action}: order is {self.status.value}")
