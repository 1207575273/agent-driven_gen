"""orders DTO(传输契约): 入参与出参与数据库表解耦。

- Create / Update: 客户端能给的字段; id / 时间戳 / 状态由服务端决定, 客户端传了也无意义。
- Public: 显式声明暴露哪些字段, 表里日后加内部字段不会自动泄露到接口。
- 出参 ``from_attributes=True``: 可直接 ``OrderPublic.model_validate(order)`` 从实体构造。
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.modules.orders.domain.model import CUSTOMER_NAME_MAX_LENGTH, SKU_MAX_LENGTH, OrderStatus


class OrderLineCreate(BaseModel):
    sku: str = Field(min_length=1, max_length=SKU_MAX_LENGTH)
    quantity: int = Field(ge=1)
    unit_price_cents: int = Field(ge=0)


class OrderCreate(BaseModel):
    customer_name: str = Field(min_length=1, max_length=CUSTOMER_NAME_MAX_LENGTH)
    lines: list[OrderLineCreate] = Field(default_factory=list)


class OrderUpdate(BaseModel):
    """部分更新: 只传想改的字段。"""

    customer_name: str | None = Field(default=None, min_length=1, max_length=CUSTOMER_NAME_MAX_LENGTH)


class OrderLinePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sku: str
    quantity: int
    unit_price_cents: int
    subtotal_cents: int


class OrderPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    customer_name: str
    status: OrderStatus
    total_cents: int
    lines: list[OrderLinePublic]
    created_at: datetime
    updated_at: datetime
