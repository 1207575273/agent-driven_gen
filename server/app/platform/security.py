"""密码哈希与访问令牌(平台层, 无业务概念)。

- 密码: argon2id(pwdlib 推荐配置), 校验时自动识别旧算法哈希以便日后升级。
- 令牌: 无状态 JWT(HS256), 只放 ``sub``(用户 id)和过期时间; 用户是否仍有效、有哪些权限
  由 iam 模块在每次请求时按 sub 回库确认, 所以停用用户 / 改角色即时生效。
- 密钥与有效期来自配置 ``auth`` 段(见 config/application*.yaml); 生产必须通过环境变量 JWT_SECRET 注入。
"""

from datetime import timedelta

import jwt
from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError

from app.platform.config import settings
from app.platform.exceptions import UnauthorizedError
from app.platform.time import utcnow

_password_hasher = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return _password_hasher.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    try:
        return _password_hasher.verify(password, hashed)
    except UnknownHashError:
        # 库里存的不是任何已知算法的哈希(脏数据 / 人工改库), 按校验失败处理而非 500
        return False


def create_access_token(subject: str, *, expires_minutes: int | None = None) -> str:
    minutes = expires_minutes if expires_minutes is not None else settings.auth.access_token_minutes
    now = utcnow()
    payload = {"sub": subject, "iat": now, "exp": now + timedelta(minutes=minutes)}
    return jwt.encode(payload, settings.auth.jwt_secret, algorithm=settings.auth.jwt_algorithm)


def decode_access_token(token: str) -> str:
    """校验签名与过期, 返回 subject; 任何问题都映射为 401。"""
    try:
        payload = jwt.decode(token, settings.auth.jwt_secret, algorithms=[settings.auth.jwt_algorithm])
    except jwt.ExpiredSignatureError as exc:
        raise UnauthorizedError("token expired") from exc
    except jwt.InvalidTokenError as exc:
        raise UnauthorizedError("invalid token") from exc
    subject = payload.get("sub")
    if not isinstance(subject, str) or not subject:
        raise UnauthorizedError("token has no subject")
    return subject
