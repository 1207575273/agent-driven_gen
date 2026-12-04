from app.modules.iam.domain.model import User
from app.modules.iam.domain.repository import UserRepository
from app.platform.exceptions import UnauthorizedError


async def require_active_user(users: UserRepository, user_id: int) -> User:
    user = await users.get(user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError("user not found or inactive")
    return user
