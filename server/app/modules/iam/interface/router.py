"""iam 路由: /auth /users /roles /permissions。只用 GET / POST; 守卫用权限码。"""

from typing import Annotated

from fastapi import APIRouter, Query, status

from app.modules.iam.application.schemas import (
    ChangePasswordRequest,
    LoginRequest,
    MePublic,
    PermissionPublic,
    RoleCreate,
    RoleListQuery,
    RolePermissionsUpdate,
    RolePublic,
    RoleUpdate,
    TokenResponse,
    UserCreate,
    UserListQuery,
    UserPublic,
    UserRolesUpdate,
    UserUpdate,
)
from app.modules.iam.domain.permissions import ROLE_READ, ROLE_WRITE, USER_READ, USER_WRITE
from app.modules.iam.interface.deps import AuthServiceDep, PermissionServiceDep, RoleServiceDep, UserServiceDep
from app.modules.iam.interface.guards import CurrentUserDep, require_permissions
from app.platform.pagination import Page

router = APIRouter()

# ---- auth ----
auth = APIRouter(prefix="/auth", tags=["auth"])


@auth.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, service: AuthServiceDep) -> TokenResponse:
    return await service.login(payload)


@auth.get("/me", response_model=MePublic)
async def me(user: CurrentUserDep, service: AuthServiceDep) -> MePublic:
    return service.me(user)


@auth.post("/change-password")
async def change_password(
    payload: ChangePasswordRequest, user: CurrentUserDep, service: AuthServiceDep
) -> dict[str, bool]:
    await service.change_password(user, payload)
    return {"success": True}


# ---- users ----
users = APIRouter(prefix="/users", tags=["users"])


@users.post(
    "", response_model=UserPublic, status_code=status.HTTP_201_CREATED, dependencies=[require_permissions(USER_WRITE)]
)
async def create_user(payload: UserCreate, service: UserServiceDep) -> UserPublic:
    return await service.create(payload)


@users.get("", response_model=Page[UserPublic], dependencies=[require_permissions(USER_READ)])
async def list_users(params: Annotated[UserListQuery, Query()], service: UserServiceDep) -> Page[UserPublic]:
    """服务端分页 / 过滤 / 排序: ?q=&is_active=&role=a&role=b&sort=username&order=desc&limit=&offset="""
    return await service.list_page(params)


@users.get("/{user_id}", response_model=UserPublic, dependencies=[require_permissions(USER_READ)])
async def get_user(user_id: int, service: UserServiceDep) -> UserPublic:
    return await service.get(user_id)


@users.post("/{user_id}/update", response_model=UserPublic, dependencies=[require_permissions(USER_WRITE)])
async def update_user(user_id: int, payload: UserUpdate, service: UserServiceDep) -> UserPublic:
    return await service.update(user_id, payload)


@users.post("/{user_id}/roles", response_model=UserPublic, dependencies=[require_permissions(USER_WRITE)])
async def set_user_roles(user_id: int, payload: UserRolesUpdate, service: UserServiceDep) -> UserPublic:
    return await service.set_roles(user_id, payload)


@users.post("/{user_id}/delete", dependencies=[require_permissions(USER_WRITE)])
async def delete_user(user_id: int, service: UserServiceDep) -> dict[str, bool]:
    await service.delete(user_id)
    return {"success": True}


# ---- roles ----
roles = APIRouter(prefix="/roles", tags=["roles"])


@roles.post(
    "", response_model=RolePublic, status_code=status.HTTP_201_CREATED, dependencies=[require_permissions(ROLE_WRITE)]
)
async def create_role(payload: RoleCreate, service: RoleServiceDep) -> RolePublic:
    return await service.create(payload)


@roles.get("", response_model=Page[RolePublic], dependencies=[require_permissions(ROLE_READ)])
async def list_roles(params: Annotated[RoleListQuery, Query()], service: RoleServiceDep) -> Page[RolePublic]:
    """服务端分页 / 过滤 / 排序: ?q=&is_system=&sort=code&order=asc&limit=&offset="""
    return await service.list_page(params)


@roles.get("/{role_id}", response_model=RolePublic, dependencies=[require_permissions(ROLE_READ)])
async def get_role(role_id: int, service: RoleServiceDep) -> RolePublic:
    return await service.get(role_id)


@roles.post("/{role_id}/update", response_model=RolePublic, dependencies=[require_permissions(ROLE_WRITE)])
async def update_role(role_id: int, payload: RoleUpdate, service: RoleServiceDep) -> RolePublic:
    return await service.update(role_id, payload)


@roles.post("/{role_id}/permissions", response_model=RolePublic, dependencies=[require_permissions(ROLE_WRITE)])
async def set_role_permissions(role_id: int, payload: RolePermissionsUpdate, service: RoleServiceDep) -> RolePublic:
    return await service.set_permissions(role_id, payload)


@roles.post("/{role_id}/delete", dependencies=[require_permissions(ROLE_WRITE)])
async def delete_role(role_id: int, service: RoleServiceDep) -> dict[str, bool]:
    await service.delete(role_id)
    return {"success": True}


# ---- permissions ----
permissions = APIRouter(prefix="/permissions", tags=["permissions"])


@permissions.get("", response_model=list[PermissionPublic], dependencies=[require_permissions(ROLE_READ)])
async def list_permissions(service: PermissionServiceDep) -> list[PermissionPublic]:
    return service.catalog()


router.include_router(auth)
router.include_router(users)
router.include_router(roles)
router.include_router(permissions)
