"""工作单元(Unit of Work): 一次用例 = 一个事务边界。

用法(应用服务内):

    order = Order.place(...)
    await repository.add(order)
    await uow.commit()            # 显式提交

- 请求作用域: 路由通过 ``UowDep`` 拿到 UoW, 请求结束自动 rollback(已提交则无事)并关闭会话。
- 请求之外(定时任务 / 脚本): ``async with UnitOfWork() as uow: ...``。
- 仓储只 flush 不 commit; commit 只在这里。
- 应用服务依赖 ``AbstractUnitOfWork``(只有 commit / rollback), 单测用 FakeUnitOfWork 替身即可。
"""

from collections.abc import AsyncGenerator
from types import TracebackType
from typing import Annotated, Protocol, Self

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.platform import db


class AbstractUnitOfWork(Protocol):
    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


class UnitOfWork:
    def __init__(self, session_factory: async_sessionmaker[AsyncSession] | None = None) -> None:
        # 延迟取 db.async_session_factory, 便于测试替换整个工厂
        self._factory = session_factory or db.async_session_factory
        self._session: AsyncSession | None = None

    @property
    def session(self) -> AsyncSession:
        if self._session is None:
            raise RuntimeError("UnitOfWork 尚未进入上下文(async with)")
        return self._session

    async def __aenter__(self) -> Self:
        self._session = self._factory()
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        tb: TracebackType | None,
    ) -> None:
        try:
            # 未提交的改动一律回滚(已提交时 rollback 是空操作)
            await self.rollback()
        finally:
            await self.session.close()
            self._session = None

    async def commit(self) -> None:
        await self.session.commit()

    async def rollback(self) -> None:
        await self.session.rollback()


async def get_uow() -> AsyncGenerator[UnitOfWork, None]:
    async with UnitOfWork() as uow:
        yield uow


UowDep = Annotated[UnitOfWork, Depends(get_uow)]
