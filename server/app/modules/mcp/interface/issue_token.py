"""离线签发受控客户端的短期 MCP 凭证。"""

import argparse
import asyncio

from app.modules.iam.application.current_user import require_active_user
from app.modules.iam.infrastructure.repository import SqlAlchemyUserRepository
from app.modules.mcp.domain.policy import DEFAULT_TOKEN_MINUTES, MAX_USER_ID, validate_config
from app.modules.mcp.infrastructure.credentials import issue_token
from app.platform.config import ConfigError, Settings, settings
from app.platform.exceptions import UnauthorizedError
from app.platform.uow import UnitOfWork


async def issue_for_user(config: Settings, user_id: int, *, minutes: int = DEFAULT_TOKEN_MINUTES) -> str:
    validate_config(config)
    if not 0 < user_id <= MAX_USER_ID:
        raise ValueError("用户 ID 应为正的 32 位整数")
    async with UnitOfWork() as uow:
        account = await require_active_user(SqlAlchemyUserRepository(uow.session), user_id)
        return issue_token(config, account, minutes=minutes)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--user-id", type=int, required=True, help="IAM 用户 ID")
    parser.add_argument("--minutes", type=int, default=DEFAULT_TOKEN_MINUTES, help="有效期(1 至 30 分钟, 默认 15 分钟)")
    args = parser.parse_args()
    try:
        token = asyncio.run(issue_for_user(settings, args.user_id, minutes=args.minutes))
    except (ConfigError, UnauthorizedError, ValueError) as exc:
        parser.error(str(exc))
    print(token)


if __name__ == "__main__":
    main()
