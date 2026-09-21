"""应用服务单测: 内存仓储 + 假 UoW 替身, 不起数据库, 只验证用例编排。"""

from collections.abc import Sequence

import pytest

from app.modules.orders.application.schemas import OrderCreate, OrderLineCreate, OrderUpdate
from app.modules.orders.application.service import OrderService
from app.modules.orders.domain.model import Order, OrderStatus
from app.platform.exceptions import NotFoundError
from app.platform.time import utcnow


class InMemoryOrderRepository:
    def __init__(self) -> None:
        self._orders: dict[int, Order] = {}
        self._seq = 0

    async def add(self, order: Order) -> None:
        self._seq += 1
        order.id = self._seq
        order.created_at = order.updated_at = utcnow()
        for index, line in enumerate(order.lines, start=1):
            line.id = index
        self._orders[order.id] = order

    async def get(self, order_id: int) -> Order | None:
        return self._orders.get(order_id)

    async def list(self, limit: int, offset: int) -> Sequence[Order]:
        return list(self._orders.values())[offset : offset + limit]

    async def count(self) -> int:
        return len(self._orders)

    async def remove(self, order: Order) -> None:
        self._orders.pop(order.id, None)


class FakeUnitOfWork:
    def __init__(self) -> None:
        self.commits = 0

    async def commit(self) -> None:
        self.commits += 1

    async def rollback(self) -> None:
        pass


@pytest.fixture
def uow_fake() -> FakeUnitOfWork:
    return FakeUnitOfWork()


@pytest.fixture
def service(uow_fake: FakeUnitOfWork) -> OrderService:
    return OrderService(InMemoryOrderRepository(), uow_fake)


def _payload() -> OrderCreate:
    return OrderCreate(customer_name="alice", lines=[OrderLineCreate(sku="sku-1", quantity=2, unit_price_cents=150)])


async def test_should_create_and_commit_once(service: OrderService, uow_fake: FakeUnitOfWork) -> None:
    created = await service.create(_payload())

    assert created.id == 1
    assert created.status is OrderStatus.DRAFT
    assert created.total_cents == 300
    assert uow_fake.commits == 1


async def test_should_raise_not_found_for_missing_order(service: OrderService) -> None:
    with pytest.raises(NotFoundError):
        await service.get(404)


async def test_should_list_page_with_total(service: OrderService) -> None:
    for _ in range(3):
        await service.create(_payload())

    page = await service.list_page(limit=2, offset=0)

    assert page.total == 3
    assert [o.id for o in page.items] == [1, 2]


async def test_should_update_customer_name_only_when_given(service: OrderService, uow_fake: FakeUnitOfWork) -> None:
    created = await service.create(_payload())

    untouched = await service.update(created.id, OrderUpdate())
    renamed = await service.update(created.id, OrderUpdate(customer_name="bob"))

    assert untouched.customer_name == "alice"
    assert renamed.customer_name == "bob"
    assert uow_fake.commits == 3


async def test_should_confirm_then_cancel_then_delete(service: OrderService) -> None:
    created = await service.create(_payload())

    confirmed = await service.confirm(created.id)
    cancelled = await service.cancel(created.id)
    await service.delete(created.id)

    assert confirmed.status is OrderStatus.CONFIRMED
    assert cancelled.status is OrderStatus.CANCELLED
    assert await service.count() == 0
