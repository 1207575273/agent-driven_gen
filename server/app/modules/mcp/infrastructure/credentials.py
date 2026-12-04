import hmac
import re
from dataclasses import dataclass, field
from datetime import timedelta

import jwt

from app.modules.iam.domain.model import User
from app.modules.mcp.domain.policy import (
    ALGORITHM,
    DEFAULT_TOKEN_MINUTES,
    ISSUER,
    MAX_TOKEN_MINUTES,
    MAX_USER_ID,
    validate_config,
)
from app.platform.config import Settings
from app.platform.exceptions import UnauthorizedError
from app.platform.time import utcnow


def _account_binding(config: Settings, account: User) -> str:
    # 随机盐让同 ID、同密码的重建账号也有不同的绑定值。
    material = f"mcp-account-binding-v1\0{account.id}\0{account.password_hash}".encode()
    return hmac.digest(config.mcp.signing_secret.get_secret_value().encode(), material, "sha256").hex()


@dataclass(frozen=True)
class VerifiedToken:
    user_id: int
    binding: str = field(repr=False)
    expires_at: int

    def require_account(self, config: Settings, account: User) -> None:
        # 验签后仍要等待请求体和数据库, 此处以实际授权时刻为准。
        if utcnow().timestamp() >= self.expires_at:
            raise UnauthorizedError("无效的 MCP 凭证")
        if account.id != self.user_id or not hmac.compare_digest(self.binding, _account_binding(config, account)):
            raise UnauthorizedError("无效的 MCP 凭证")


def issue_token(config: Settings, account: User, *, minutes: int = DEFAULT_TOKEN_MINUTES) -> str:
    validate_config(config)
    if not 0 < account.id <= MAX_USER_ID or not 0 < minutes <= MAX_TOKEN_MINUTES:
        raise ValueError("用户 ID 应为正的 32 位整数, 有效期应在 1 至 30 分钟之间")
    if not account.is_active:
        raise UnauthorizedError("账号已停用")
    now = utcnow()
    claims = {
        "sub": str(account.id),
        "account_binding": _account_binding(config, account),
        "iss": ISSUER,
        "aud": config.mcp.audience,
        "iat": now,
        "exp": now + timedelta(minutes=minutes),
    }
    return jwt.encode(claims, config.mcp.signing_secret.get_secret_value(), algorithm=ALGORITHM)


def verify_token(config: Settings, token: str) -> VerifiedToken:
    validate_config(config)
    try:
        claims = jwt.decode(
            token,
            config.mcp.signing_secret.get_secret_value(),
            algorithms=[ALGORITHM],
            audience=config.mcp.audience,
            issuer=ISSUER,
            options={"require": ["sub", "iss", "aud", "iat", "exp", "account_binding"], "strict_aud": True},
        )
        subject = claims["sub"]
        if not isinstance(subject, str) or not re.fullmatch(r"[1-9][0-9]{0,9}", subject):
            raise ValueError
        user_id = int(subject)
        binding = claims["account_binding"]
        if user_id > MAX_USER_ID or not isinstance(binding, str) or not re.fullmatch(r"[0-9a-f]{64}", binding):
            raise ValueError
        issued, expires = claims["iat"], claims["exp"]
        if type(issued) is not int or type(expires) is not int or not 0 < expires - issued <= MAX_TOKEN_MINUTES * 60:
            raise ValueError
    except (jwt.InvalidTokenError, ValueError, OverflowError, TypeError):
        raise UnauthorizedError("无效的 MCP 凭证") from None
    return VerifiedToken(user_id=user_id, binding=binding, expires_at=expires)
