"""登录 / 当前用户 / 改密码。令牌只带用户 id, 权限每次请求回库取(见 interface/guards.py)。"""

from app.modules.iam.application.schemas import ChangePasswordRequest, LoginRequest, MePublic, TokenResponse
from app.modules.iam.domain.exceptions import InactiveUserError, InvalidCredentialsError, WrongPasswordError
from app.modules.iam.domain.model import User
from app.modules.iam.domain.repository import UserRepository
from app.platform.config import settings
from app.platform.security import create_access_token, hash_password, verify_password
from app.platform.uow import AbstractUnitOfWork


class AuthService:
    def __init__(self, users: UserRepository, uow: AbstractUnitOfWork) -> None:
        self._users = users
        self._uow = uow

    async def login(self, payload: LoginRequest) -> TokenResponse:
        user = await self._users.get_by_username(payload.username)
        # 用户不存在与密码错误返回同一错误, 不泄露账号是否存在
        if user is None or not verify_password(payload.password, user.password_hash):
            raise InvalidCredentialsError("invalid username or password")
        if not user.is_active:
            raise InactiveUserError("user is inactive")
        minutes = settings.auth.access_token_minutes
        return TokenResponse(access_token=create_access_token(str(user.id)), expires_in_minutes=minutes)

    def me(self, user: User) -> MePublic:
        return MePublic.model_validate(user)

    async def change_password(self, user: User, payload: ChangePasswordRequest) -> None:
        if not verify_password(payload.old_password, user.password_hash):
            raise WrongPasswordError("old password does not match")
        user.set_password_hash(hash_password(payload.new_password))
        await self._uow.commit()
