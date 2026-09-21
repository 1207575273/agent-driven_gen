"""定时任务测试: 直接 await job, 用测试会话工厂替换默认工厂隔离数据库。"""

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.modules.orders.application import jobs
from app.modules.orders.domain.model import Order
from app.platform import db


async def test_should_count_orders_via_service(
    session_factory: async_sessionmaker[AsyncSession], monkeypatch: pytest.MonkeyPatch
) -> None:
    async with session_factory() as session:
        session.add(Order.place("x", [("sku", 1, 100)]))
        await session.commit()
    # UnitOfWork 延迟读取 db.async_session_factory, 替换后 job 自建的 UoW 就落到测试库
    monkeypatch.setattr(db, "async_session_factory", session_factory)

    await jobs.log_order_count()  # 不抛异常即通过
