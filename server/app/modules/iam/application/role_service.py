"""角色用例: CRUD + 绑定权限码。系统角色不可删除; 绑定前校验权限码在目录里。"""

from app.modules.iam.application.permission_service import PermissionService
from app.modules.iam.application.schemas import (
    RoleCreate,
    RoleListQuery,
    RolePermissionsUpdate,
    RolePublic,
    RoleUpdate,
)
from app.modules.iam.domain.exceptions import RoleCodeTakenError
from app.modules.iam.domain.model import Role
from app.modules.iam.domain.repository import RoleRepository
from app.platform.exceptions import NotFoundError
from app.platform.pagination import Page
from app.platform.uow import AbstractUnitOfWork

RESOURCE = "Role"


async def list_role_page(repository: RoleRepository, query: RoleListQuery) -> Page[RolePublic]:
    roles = await repository.list(query)
    total = await repository.count(query)
    return Page(
        items=[RolePublic.model_validate(role) for role in roles], total=total, limit=query.limit, offset=query.offset
    )


class RoleService:
    def __init__(self, repository: RoleRepository, permissions: PermissionService, uow: AbstractUnitOfWork) -> None:
        self._repository = repository
        self._permissions = permissions
        self._uow = uow

    async def create(self, payload: RoleCreate) -> RolePublic:
        if await self._repository.get_by_code(payload.code) is not None:
            raise RoleCodeTakenError(f"role code {payload.code!r} already exists")
        self._permissions.ensure_known(payload.permission_codes)
        role = Role.create(payload.code, payload.name, payload.description)
        role.set_permissions(payload.permission_codes)
        await self._repository.add(role)
        await self._uow.commit()
        return RolePublic.model_validate(role)

    async def get(self, role_id: int) -> RolePublic:
        return RolePublic.model_validate(await self._load(role_id))

    async def list_page(self, query: RoleListQuery) -> Page[RolePublic]:
        return await list_role_page(self._repository, query)

    async def update(self, role_id: int, payload: RoleUpdate) -> RolePublic:
        role = await self._load(role_id)
        if payload.name is not None:
            role.name = payload.name
        if payload.description is not None:
            role.description = payload.description
        await self._uow.commit()
        return RolePublic.model_validate(role)

    async def set_permissions(self, role_id: int, payload: RolePermissionsUpdate) -> RolePublic:
        role = await self._load(role_id)
        self._permissions.ensure_known(payload.permission_codes)
        role.set_permissions(payload.permission_codes)
        await self._uow.commit()
        return RolePublic.model_validate(role)

    async def delete(self, role_id: int) -> None:
        role = await self._load(role_id)
        role.ensure_deletable(await self._repository.count_holders(role.id))
        await self._repository.remove(role)
        await self._uow.commit()

    async def _load(self, role_id: int) -> Role:
        role = await self._repository.get(role_id)
        if role is None:
            raise NotFoundError(RESOURCE, role_id)
        return role
