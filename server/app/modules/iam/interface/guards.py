"""认证与权限守卫: 其他模块的路由直接从这里 import。

    from app.modules.iam.interface.guards import CurrentUserDep, require_permissions

    @router.get("", dependencies=[require_permissions("ticket:read")])
    async def list_tickets(...): ...

- ``CurrentUserDep``: 解析 Bearer 令牌 -> 回库取用户 -> 校验启用; 失败 401。
- ``require_permissions(*codes)``: 在此基础上校验角色权限码(``*`` 通配); 失败 403。
每次请求回库一次, 因此停用用户 / 改角色即时生效, 不用等令牌过期。
"""

from typing import Annotated, Any

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.modules.iam.domain.model import User
from app.modules.iam.infrastructure.repository import SqlAlchemyUserRepository
from app.platform.exceptions import ForbiddenError, UnauthorizedError
from app.platform.security import decode_access_token
from app.platform.uow import UowDep

# auto_error=False: 没带头时由我们抛统一格式的 401, 而不是 FastAPI 默认的 403
_bearer = HTTPBearer(auto_error=False)
BearerDep = Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]


async def get_current_user(credentials: BearerDep, uow: UowDep) -> User:
    if credentials is None:
        raise UnauthorizedError("missing bearer token")
    subject = decode_access_token(credentials.credentials)
    if not subject.isdigit():
        raise UnauthorizedError("invalid token subject")
    user = await SqlAlchemyUserRepository(uow.session).get(int(subject))
    if user is None or not user.is_active:
        raise UnauthorizedError("user not found or inactive")
    return user


CurrentUserDep = Annotated[User, Depends(get_current_user)]


def require_permissions(*codes: str) -> Any:
    """返回可放进 ``dependencies=[...]`` 的守卫; 也可作为参数依赖拿到当前用户。"""

    async def _guard(user: CurrentUserDep) -> User:
        if not user.has_permissions(codes):
            raise ForbiddenError(f"missing permission: {', '.join(codes)}")
        return user

    return Depends(_guard)
