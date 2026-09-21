"""pytest 根夹具(server/ 下所有测试共用, 含各模块就近的 tests/)。

- 进程启动前把 profile 钉为 test(读 config/application-test.yaml), 再导入应用。
- 每个测试用独立的内存 SQLite: ``uow`` 夹具给应用层 / 仓储测试, ``client`` 夹具覆盖
  ``get_uow`` 让整条请求链落到同一个测试引擎上。
"""

import os

os.environ.setdefault("APP_PROFILE", "test")

from collections.abc import AsyncGenerator

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.main import app
from app.platform.db import Base
from app.platform.uow import UnitOfWork, get_uow


@pytest_asyncio.fixture
async def engine() -> AsyncGenerator[AsyncEngine, None]:
    test_engine = create_async_engine(
        "sqlite+aiosqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield test_engine
    await test_engine.dispose()


@pytest_asyncio.fixture
async def session_factory(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(engine, expire_on_commit=False)


@pytest_asyncio.fixture
async def uow(session_factory: async_sessionmaker[AsyncSession]) -> AsyncGenerator[UnitOfWork, None]:
    async with UnitOfWork(session_factory=session_factory) as unit:
        yield unit


@pytest_asyncio.fixture
async def client(session_factory: async_sessionmaker[AsyncSession]) -> AsyncGenerator[AsyncClient, None]:
    async def _override_get_uow() -> AsyncGenerator[UnitOfWork, None]:
        async with UnitOfWork(session_factory=session_factory) as unit:
            yield unit

    app.dependency_overrides[get_uow] = _override_get_uow
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as http_client:
        yield http_client
    app.dependency_overrides.clear()
