"""工作单元测试: 提交落库; 未提交则回滚; 异常回滚; 上下文外访问 session 报错。"""

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.modules.iam.domain.model import User
from app.platform.uow import UnitOfWork


async def _count_users(factory: async_sessionmaker[AsyncSession]) -> int:
    async with factory() as session:
        return int(await session.scalar(select(func.count()).select_from(User)) or 0)


async def test_should_persist_after_commit(session_factory: async_sessionmaker[AsyncSession]) -> None:
    async with UnitOfWork(session_factory=session_factory) as uow:
        uow.session.add(User.create("alice", "Alice", "hash"))
        await uow.commit()

    assert await _count_users(session_factory) == 1


async def test_should_rollback_when_not_committed(session_factory: async_sessionmaker[AsyncSession]) -> None:
    async with UnitOfWork(session_factory=session_factory) as uow:
        uow.session.add(User.create("ghost", "Ghost", "hash"))
        await uow.session.flush()

    assert await _count_users(session_factory) == 0


async def test_should_rollback_when_exception_raised(session_factory: async_sessionmaker[AsyncSession]) -> None:
    with pytest.raises(RuntimeError):
        async with UnitOfWork(session_factory=session_factory) as uow:
            uow.session.add(User.create("boom", "Boom", "hash"))
            raise RuntimeError("fail inside uow")

    assert await _count_users(session_factory) == 0


def test_should_raise_when_session_accessed_outside_context() -> None:
    with pytest.raises(RuntimeError):
        _ = UnitOfWork().session
