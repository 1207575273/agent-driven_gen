"""应用服务单测: 内存仓储 + 假 UoW 替身, 不起数据库, 只验证用例编排与错误分支。"""

from collections.abc import Sequence

import pytest

from app.modules.iam.application.auth_service import AuthService
from app.modules.iam.application.permission_service import PermissionService
from app.modules.iam.application.role_service import RoleService
from app.modules.iam.application.schemas import (
    LoginRequest,
    RoleCreate,
    RoleListQuery,
    RolePermissionsUpdate,
    UserCreate,
    UserListQuery,
)
from app.modules.iam.application.user_service import UserService
from app.modules.iam.domain.exceptions import (
    InactiveUserError,
    InvalidCredentialsError,
    RoleCodeTakenError,
    SystemRoleError,
    UnknownPermissionError,
    UsernameTakenError,
)
from app.modules.iam.domain.model import Role, User
from app.modules.registry import MODULES
from app.platform.exceptions import NotFoundError
from app.platform.security import hash_password
from app.platform.time import utcnow


class InMemoryUserRepository:
    def __init__(self) -> None:
        self.items: dict[int, User] = {}
        self._seq = 0

    async def add(self, user: User) -> None:
        self._seq += 1
        user.id = self._seq
        user.created_at = user.updated_at = utcnow()
        self.items[user.id] = user

    async def get(self, user_id: int) -> User | None:
        return self.items.get(user_id)

    async def get_by_username(self, username: str) -> User | None:
        return next((u for u in self.items.values() if u.username == username), None)

    def _filtered(self, query: UserListQuery) -> list[User]:
        users = list(self.items.values())
        if query.q:
            users = [u for u in users if query.q in u.username or query.q in u.display_name]
        if query.is_active is not None:
            users = [u for u in users if u.is_active is query.is_active]
        return users

    async def list(self, query: UserListQuery) -> Sequence[User]:
        return self._filtered(query)[query.offset : query.offset + query.limit]

    async def count(self, query: UserListQuery) -> int:
        return len(self._filtered(query))

    async def remove(self, user: User) -> None:
        self.items.pop(user.id, None)


class InMemoryRoleRepository:
    def __init__(self) -> None:
        self.items: dict[int, Role] = {}
        self.holders: dict[int, int] = {}
        self._seq = 0

    async def add(self, role: Role) -> None:
        self._seq += 1
        role.id = self._seq
        role.created_at = role.updated_at = utcnow()
        self.items[role.id] = role

    async def get(self, role_id: int) -> Role | None:
        return self.items.get(role_id)

    async def get_by_code(self, code: str) -> Role | None:
        return next((r for r in self.items.values() if r.code == code), None)

    async def get_by_codes(self, codes: Sequence[str]) -> Sequence[Role]:
        return [r for r in self.items.values() if r.code in codes]

    def _filtered(self, query: RoleListQuery) -> list[Role]:
        roles = list(self.items.values())
        if query.q:
            roles = [r for r in roles if query.q in r.code or query.q in r.name]
        return roles

    async def list(self, query: RoleListQuery) -> Sequence[Role]:
        return self._filtered(query)[query.offset : query.offset + query.limit]

    async def count(self, query: RoleListQuery) -> int:
        return len(self._filtered(query))

    async def count_holders(self, role_id: int) -> int:
        return self.holders.get(role_id, 0)

    async def remove(self, role: Role) -> None:
        self.items.pop(role.id, None)


class FakeUnitOfWork:
    def __init__(self) -> None:
        self.commits = 0

    async def commit(self) -> None:
        self.commits += 1

    async def rollback(self) -> None:
        pass


@pytest.fixture
def users_repo() -> InMemoryUserRepository:
    return InMemoryUserRepository()


@pytest.fixture
def roles_repo() -> InMemoryRoleRepository:
    return InMemoryRoleRepository()


@pytest.fixture
def uow_fake() -> FakeUnitOfWork:
    return FakeUnitOfWork()


@pytest.fixture
def role_service(roles_repo: InMemoryRoleRepository, uow_fake: FakeUnitOfWork) -> RoleService:
    return RoleService(roles_repo, PermissionService(MODULES), uow_fake)


@pytest.fixture
def user_service(
    users_repo: InMemoryUserRepository, roles_repo: InMemoryRoleRepository, uow_fake: FakeUnitOfWork
) -> UserService:
    return UserService(users_repo, roles_repo, uow_fake)


@pytest.fixture
def auth_service(users_repo: InMemoryUserRepository, uow_fake: FakeUnitOfWork) -> AuthService:
    return AuthService(users_repo, uow_fake)


# ---- auth ----
async def test_should_issue_token_on_valid_login(users_repo: InMemoryUserRepository, auth_service: AuthService) -> None:
    await users_repo.add(User.create("alice", "Alice", hash_password("pw123456")))

    token = await auth_service.login(LoginRequest(username="alice", password="pw123456"))

    assert token.token_type == "bearer"
    assert token.access_token


async def test_should_reject_unknown_user_and_wrong_password_alike(
    users_repo: InMemoryUserRepository, auth_service: AuthService
) -> None:
    await users_repo.add(User.create("alice", "Alice", hash_password("pw123456")))

    with pytest.raises(InvalidCredentialsError):
        await auth_service.login(LoginRequest(username="nobody", password="pw123456"))
    with pytest.raises(InvalidCredentialsError):
        await auth_service.login(LoginRequest(username="alice", password="wrong"))


async def test_should_reject_inactive_user(users_repo: InMemoryUserRepository, auth_service: AuthService) -> None:
    user = User.create("alice", "Alice", hash_password("pw123456"))
    user.deactivate()
    await users_repo.add(user)

    with pytest.raises(InactiveUserError):
        await auth_service.login(LoginRequest(username="alice", password="pw123456"))


# ---- roles ----
async def test_should_reject_unknown_permission_code(role_service: RoleService) -> None:
    with pytest.raises(UnknownPermissionError, match="ghost:fly"):
        await role_service.create(RoleCreate(code="x", name="X", permission_codes=["ghost:fly"]))


async def test_should_reject_duplicate_role_code(role_service: RoleService) -> None:
    await role_service.create(RoleCreate(code="viewer", name="V"))

    with pytest.raises(RoleCodeTakenError):
        await role_service.create(RoleCreate(code="viewer", name="V2"))


async def test_should_refuse_to_delete_role_with_holders(
    role_service: RoleService, roles_repo: InMemoryRoleRepository
) -> None:
    created = await role_service.create(RoleCreate(code="viewer", name="V"))
    roles_repo.holders[created.id] = 1

    with pytest.raises(SystemRoleError, match="assigned"):
        await role_service.delete(created.id)


async def test_should_set_permissions_and_commit(role_service: RoleService, uow_fake: FakeUnitOfWork) -> None:
    created = await role_service.create(RoleCreate(code="viewer", name="V"))

    updated = await role_service.set_permissions(created.id, RolePermissionsUpdate(permission_codes=["user:read"]))

    assert updated.permission_codes == ["user:read"]
    assert uow_fake.commits == 2


# ---- users ----
async def test_should_reject_duplicate_username(user_service: UserService) -> None:
    await user_service.create(UserCreate(username="alice", display_name="A", password="pw123456"))

    with pytest.raises(UsernameTakenError):
        await user_service.create(UserCreate(username="alice", display_name="A2", password="pw123456"))


async def test_should_reject_unknown_role_code_on_create(user_service: UserService) -> None:
    with pytest.raises(NotFoundError, match="ghost"):
        await user_service.create(
            UserCreate(username="alice", display_name="A", password="pw123456", role_codes=["ghost"])
        )


async def test_should_filter_and_page_users(user_service: UserService) -> None:
    for name in ("alice", "alina", "bob"):
        await user_service.create(UserCreate(username=name, display_name=name.title(), password="pw123456"))

    page = await user_service.list_page(UserListQuery(q="ali", limit=1, offset=1))

    assert page.total == 2
    assert [u.username for u in page.items] == ["alina"]
