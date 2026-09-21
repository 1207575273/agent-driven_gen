"""orders 应用服务: 一个方法 = 一个用例。

职责边界:
- 取聚合 -> 调聚合方法(规则在实体里) -> 仓储 -> ``uow.commit()`` -> 映射为 DTO 返回。
- 抛 NotFoundError 等业务异常, 由平台层全局处理器映射为 HTTP。
- 不写 SQL、不 import FastAPI。
"""

from app.modules.orders.application.schemas import OrderCreate, OrderPublic, OrderUpdate
from app.modules.orders.domain.model import Order
from app.modules.orders.domain.repository import OrderRepository
from app.platform.exceptions import NotFoundError
from app.platform.pagination import Page
from app.platform.uow import AbstractUnitOfWork

RESOURCE = "Order"


class OrderService:
    def __init__(self, repository: OrderRepository, uow: AbstractUnitOfWork) -> None:
        self._repository = repository
        self._uow = uow

    async def create(self, payload: OrderCreate) -> OrderPublic:
        order = Order.place(
            payload.customer_name,
            [(line.sku, line.quantity, line.unit_price_cents) for line in payload.lines],
        )
        await self._repository.add(order)
        await self._uow.commit()
        return OrderPublic.model_validate(order)

    async def get(self, order_id: int) -> OrderPublic:
        return OrderPublic.model_validate(await self._load(order_id))

    async def list_page(self, limit: int, offset: int) -> Page[OrderPublic]:
        orders = await self._repository.list(limit, offset)
        total = await self._repository.count()
        return Page(items=[OrderPublic.model_validate(o) for o in orders], total=total, limit=limit, offset=offset)

    async def count(self) -> int:
        return await self._repository.count()

    async def update(self, order_id: int, payload: OrderUpdate) -> OrderPublic:
        order = await self._load(order_id)
        if payload.customer_name is not None:
            order.rename_customer(payload.customer_name)
        await self._uow.commit()
        return OrderPublic.model_validate(order)

    async def confirm(self, order_id: int) -> OrderPublic:
        order = await self._load(order_id)
        order.confirm()
        await self._uow.commit()
        return OrderPublic.model_validate(order)

    async def cancel(self, order_id: int) -> OrderPublic:
        order = await self._load(order_id)
        order.cancel()
        await self._uow.commit()
        return OrderPublic.model_validate(order)

    async def delete(self, order_id: int) -> None:
        order = await self._load(order_id)
        await self._repository.remove(order)
        await self._uow.commit()

    async def _load(self, order_id: int) -> Order:
        order = await self._repository.get(order_id)
        if order is None:
            raise NotFoundError(RESOURCE, order_id)
        return order
