"""pytest 根夹具(server/ 下所有测试共用, 含各模块就近的 tests/)。

- 进程启动前把 profile 钉为 test(读 config/application-test.yaml), 再导入应用。
- 每个测试用独立的内存 SQLite: ``uow`` 夹具给应用层 / 仓储测试; HTTP 夹具通过覆盖 ``get_uow``
  让整条请求链落到同一个测试引擎上。
- 三个互相独立的 HTTP 客户端(可在同一个测试里同时用):
  ``client`` 匿名; ``admin_client`` 平台管理员(权限 ``*``); ``member_client`` 普通成员(无管理权限)。
  认证走真实 JWT 与真实守卫, 不 mock。
"""

import os

os.environ.setdefault("APP_PROFILE", "test")

from collections.abc import AsyncGenerator
from dataclasses import dataclass

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.main import app
from app.modules.iam.domain.model import Role, User
from app.modules.iam.domain.permissions import ALL_PERMISSIONS, ROLE_MEMBER, ROLE_PLATFORM_ADMIN
from app.platform.db import Base
from app.platform.security import create_access_token, hash_password
from app.platform.uow import UnitOfWork, get_uow

ADMIN_USERNAME = "admin"
ADMIN_PASSWORD = "admin123"
MEMBER_USERNAME = "bob"
MEMBER_PASSWORD = "bob12345"
BASE_URL = "http://test"


@dataclass(frozen=True)
class SeededUsers:
    admin_id: int
    member_id: int


def bearer(user_id: int) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(str(user_id))}"}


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
async def seeded(session_factory: async_sessionmaker[AsyncSession]) -> SeededUsers:
    """等价于种子迁移的最小数据: 两个系统角色 + 一个管理员 + 一个普通成员。"""
    async with session_factory() as session:
        admin_role = Role.create(ROLE_PLATFORM_ADMIN, "平台管理员", is_system=True)
        admin_role.set_permissions([ALL_PERMISSIONS])
        member_role = Role.create(ROLE_MEMBER, "普通成员", is_system=True)
        admin = User.create(ADMIN_USERNAME, "平台管理员", hash_password(ADMIN_PASSWORD))
        admin.assign_roles([admin_role])
        member = User.create(MEMBER_USERNAME, "Bob", hash_password(MEMBER_PASSWORD))
        member.assign_roles([member_role])
        session.add_all([admin_role, member_role, admin, member])
        await session.commit()
        return SeededUsers(admin_id=admin.id, member_id=member.id)


@pytest_asyncio.fixture
async def app_on_test_db(session_factory: async_sessionmaker[AsyncSession]) -> AsyncGenerator[None, None]:
    """把应用的 get_uow 指向测试引擎; 所有 HTTP 客户端夹具都依赖它, 用完统一还原。"""

    async def _override_get_uow() -> AsyncGenerator[UnitOfWork, None]:
        async with UnitOfWork(session_factory=session_factory) as unit:
            yield unit

    app.dependency_overrides[get_uow] = _override_get_uow
    yield
    app.dependency_overrides.pop(get_uow, None)


@pytest_asyncio.fixture
async def client(app_on_test_db: None) -> AsyncGenerator[AsyncClient, None]:
    async with AsyncClient(transport=ASGITransport(app=app), base_url=BASE_URL) as http_client:
        yield http_client


@pytest_asyncio.fixture
async def admin_client(app_on_test_db: None, seeded: SeededUsers) -> AsyncGenerator[AsyncClient, None]:
    headers = bearer(seeded.admin_id)
    async with AsyncClient(transport=ASGITransport(app=app), base_url=BASE_URL, headers=headers) as http_client:
        yield http_client


@pytest_asyncio.fixture
async def member_client(app_on_test_db: None, seeded: SeededUsers) -> AsyncGenerator[AsyncClient, None]:
    headers = bearer(seeded.member_id)
    async with AsyncClient(transport=ASGITransport(app=app), base_url=BASE_URL, headers=headers) as http_client:
        yield http_client
