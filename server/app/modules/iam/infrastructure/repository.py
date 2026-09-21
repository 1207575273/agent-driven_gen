"""UserRepository / RoleRepository 的 SQLAlchemy 实现: 只 flush 不 commit。"""

from collections.abc import Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.iam.domain.model import Role, User, user_roles


class SqlAlchemyUserRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def add(self, user: User) -> None:
        self._session.add(user)
        await self._session.flush()

    async def get(self, user_id: int) -> User | None:
        return await self._session.get(User, user_id)

    async def get_by_username(self, username: str) -> User | None:
        return (await self._session.scalars(select(User).where(User.username == username))).first()

    async def list(self, limit: int, offset: int) -> Sequence[User]:
        result = await self._session.scalars(select(User).order_by(User.id).limit(limit).offset(offset))
        return result.all()

    async def count(self) -> int:
        return int(await self._session.scalar(select(func.count()).select_from(User)) or 0)

    async def remove(self, user: User) -> None:
        await self._session.delete(user)
        await self._session.flush()


class SqlAlchemyRoleRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def add(self, role: Role) -> None:
        self._session.add(role)
        await self._session.flush()

    async def get(self, role_id: int) -> Role | None:
        return await self._session.get(Role, role_id)

    async def get_by_code(self, code: str) -> Role | None:
        return (await self._session.scalars(select(Role).where(Role.code == code))).first()

    async def get_by_codes(self, codes: Sequence[str]) -> Sequence[Role]:
        if not codes:
            return []
        result = await self._session.scalars(select(Role).where(Role.code.in_(codes)).order_by(Role.code))
        return result.all()

    async def list(self, limit: int, offset: int) -> Sequence[Role]:
        result = await self._session.scalars(select(Role).order_by(Role.id).limit(limit).offset(offset))
        return result.all()

    async def count(self) -> int:
        return int(await self._session.scalar(select(func.count()).select_from(Role)) or 0)

    async def count_holders(self, role_id: int) -> int:
        stmt = select(func.count()).select_from(user_roles).where(user_roles.c.role_id == role_id)
        return int(await self._session.scalar(stmt) or 0)

    async def remove(self, role: Role) -> None:
        await self._session.delete(role)
        await self._session.flush()
