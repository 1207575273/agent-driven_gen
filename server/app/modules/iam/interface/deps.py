"""依赖装配: uow -> repositories -> services。"""

from typing import Annotated

from fastapi import Depends, Request

from app.modules.iam.application.auth_service import AuthService
from app.modules.iam.application.permission_service import PermissionService
from app.modules.iam.application.role_service import RoleService
from app.modules.iam.application.user_service import UserService
from app.modules.iam.infrastructure.repository import SqlAlchemyRoleRepository, SqlAlchemyUserRepository
from app.platform.uow import UowDep


def get_permission_service(request: Request) -> PermissionService:
    return PermissionService(request.app.state.modules)


PermissionServiceDep = Annotated[PermissionService, Depends(get_permission_service)]


def get_auth_service(uow: UowDep) -> AuthService:
    return AuthService(SqlAlchemyUserRepository(uow.session), uow)


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]


def get_user_service(uow: UowDep) -> UserService:
    return UserService(SqlAlchemyUserRepository(uow.session), SqlAlchemyRoleRepository(uow.session), uow)


UserServiceDep = Annotated[UserService, Depends(get_user_service)]


def get_role_service(uow: UowDep, permissions: PermissionServiceDep) -> RoleService:
    return RoleService(SqlAlchemyRoleRepository(uow.session), permissions, uow)


RoleServiceDep = Annotated[RoleService, Depends(get_role_service)]
