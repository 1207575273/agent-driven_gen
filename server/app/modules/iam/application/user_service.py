"""用户用例: CRUD + 分配角色。密码在这里哈希后才进实体; 出参永远不带哈希。"""

from collections.abc import Sequence

from app.modules.iam.application.schemas import UserCreate, UserListQuery, UserPublic, UserRolesUpdate, UserUpdate
from app.modules.iam.domain.exceptions import UsernameTakenError
from app.modules.iam.domain.model import Role, User
from app.modules.iam.domain.repository import RoleRepository, UserRepository
from app.platform.exceptions import NotFoundError
from app.platform.pagination import Page
from app.platform.security import hash_password
from app.platform.uow import AbstractUnitOfWork

RESOURCE = "User"


class UserService:
    def __init__(self, users: UserRepository, roles: RoleRepository, uow: AbstractUnitOfWork) -> None:
        self._users = users
        self._roles = roles
        self._uow = uow

    async def create(self, payload: UserCreate) -> UserPublic:
        if await self._users.get_by_username(payload.username) is not None:
            raise UsernameTakenError(f"username {payload.username!r} already exists")
        user = User.create(payload.username, payload.display_name, hash_password(payload.password))
        user.assign_roles(await self._resolve_roles(payload.role_codes))
        await self._users.add(user)
        await self._uow.commit()
        return UserPublic.model_validate(user)

    async def get(self, user_id: int) -> UserPublic:
        return UserPublic.model_validate(await self._load(user_id))

    async def list_page(self, query: UserListQuery) -> Page[UserPublic]:
        users = await self._users.list(query)
        total = await self._users.count(query)
        return Page(
            items=[UserPublic.model_validate(u) for u in users], total=total, limit=query.limit, offset=query.offset
        )

    async def update(self, user_id: int, payload: UserUpdate) -> UserPublic:
        user = await self._load(user_id)
        if payload.display_name is not None:
            user.rename(payload.display_name)
        if payload.is_active is True:
            user.activate()
        if payload.is_active is False:
            user.deactivate()
        if payload.password is not None:
            user.set_password_hash(hash_password(payload.password))
        await self._uow.commit()
        return UserPublic.model_validate(user)

    async def set_roles(self, user_id: int, payload: UserRolesUpdate) -> UserPublic:
        user = await self._load(user_id)
        user.assign_roles(await self._resolve_roles(payload.role_codes))
        await self._uow.commit()
        return UserPublic.model_validate(user)

    async def delete(self, user_id: int) -> None:
        user = await self._load(user_id)
        await self._users.remove(user)
        await self._uow.commit()

    async def _load(self, user_id: int) -> User:
        user = await self._users.get(user_id)
        if user is None:
            raise NotFoundError(RESOURCE, user_id)
        return user

    async def _resolve_roles(self, codes: Sequence[str]) -> list[Role]:
        roles = list(await self._roles.get_by_codes(codes))
        missing = sorted(set(codes) - {role.code for role in roles})
        if missing:
            raise NotFoundError("Role", missing)
        return roles
