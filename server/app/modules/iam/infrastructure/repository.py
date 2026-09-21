"""UserRepository / RoleRepository 的 SQLAlchemy 实现: 只 flush 不 commit。

列表: 过滤条件由 ``_user_filters / _role_filters`` 统一生成, ``list`` 与 ``count`` 共用, 保证口径一致;
排序字段来自 DTO 的 Literal 白名单, 这里只做名字到列的映射。
"""

from collections.abc import Sequence
from typing import Any

from sqlalchemy import ColumnElement, Select, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import InstrumentedAttribute

from app.modules.iam.application.schemas import RoleListQuery, UserListQuery
from app.modules.iam.domain.model import Role, User, user_roles
from app.platform.pagination import SortOrder

_USER_SORT_COLUMNS = {
    "id": User.id,
    "username": User.username,
    "display_name": User.display_name,
    "is_active": User.is_active,
    "created_at": User.created_at,
}
_ROLE_SORT_COLUMNS = {
    "id": Role.id,
    "code": Role.code,
    "name": Role.name,
    "created_at": Role.created_at,
}


def _like(term: str) -> str:
    return f"%{term.strip()}%"


def _user_filters(query: UserListQuery) -> list[ColumnElement[bool]]:
    conditions: list[ColumnElement[bool]] = []
    if query.q:
        conditions.append(or_(User.username.ilike(_like(query.q)), User.display_name.ilike(_like(query.q))))
    if query.is_active is not None:
        conditions.append(User.is_active.is_(query.is_active))
    if query.role:
        # 0 外键: 通过关联表子查询筛"持有任一给定角色码"的用户
        holder_ids = select(user_roles.c.user_id).where(
            user_roles.c.role_id.in_(select(Role.id).where(Role.code.in_(query.role)))
        )
        conditions.append(User.id.in_(holder_ids))
    return conditions


def _role_filters(query: RoleListQuery) -> list[ColumnElement[bool]]:
    conditions: list[ColumnElement[bool]] = []
    if query.q:
        conditions.append(or_(Role.code.ilike(_like(query.q)), Role.name.ilike(_like(query.q))))
    if query.is_system is not None:
        conditions.append(Role.is_system.is_(query.is_system))
    return conditions


def _apply_order[T](stmt: Select[tuple[T]], column: InstrumentedAttribute[Any], order: SortOrder) -> Select[tuple[T]]:
    return stmt.order_by(column.desc() if order is SortOrder.DESC else column.asc())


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

    async def list(self, query: UserListQuery) -> Sequence[User]:
        stmt = select(User).where(*_user_filters(query))
        stmt = _apply_order(stmt, _USER_SORT_COLUMNS[query.sort or "id"], query.order)
        # 次序键保证分页稳定
        stmt = stmt.order_by(User.id).limit(query.limit).offset(query.offset)
        return (await self._session.scalars(stmt)).all()

    async def count(self, query: UserListQuery) -> int:
        stmt = select(func.count()).select_from(User).where(*_user_filters(query))
        return int(await self._session.scalar(stmt) or 0)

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

    async def list(self, query: RoleListQuery) -> Sequence[Role]:
        stmt = select(Role).where(*_role_filters(query))
        stmt = _apply_order(stmt, _ROLE_SORT_COLUMNS[query.sort or "id"], query.order)
        stmt = stmt.order_by(Role.id).limit(query.limit).offset(query.offset)
        return (await self._session.scalars(stmt)).all()

    async def count(self, query: RoleListQuery) -> int:
        stmt = select(func.count()).select_from(Role).where(*_role_filters(query))
        return int(await self._session.scalar(stmt) or 0)

    async def count_holders(self, role_id: int) -> int:
        stmt = select(func.count()).select_from(user_roles).where(user_roles.c.role_id == role_id)
        return int(await self._session.scalar(stmt) or 0)

    async def remove(self, role: Role) -> None:
        await self._session.delete(role)
        await self._session.flush()
