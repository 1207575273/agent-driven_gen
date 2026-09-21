"""OrderRepository 的 SQLAlchemy 实现: 只做数据访问, 不含业务规则, 只 flush 不 commit。"""

from collections.abc import Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.orders.domain.model import Order


class SqlAlchemyOrderRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def add(self, order: Order) -> None:
        self._session.add(order)
        await self._session.flush()

    async def get(self, order_id: int) -> Order | None:
        return await self._session.get(Order, order_id)

    async def list(self, limit: int, offset: int) -> Sequence[Order]:
        result = await self._session.scalars(select(Order).order_by(Order.id).limit(limit).offset(offset))
        return result.all()

    async def count(self) -> int:
        result = await self._session.scalar(select(func.count()).select_from(Order))
        return int(result or 0)

    async def remove(self, order: Order) -> None:
        await self._session.delete(order)
        await self._session.flush()
