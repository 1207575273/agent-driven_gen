"""seed iam: 系统角色 platform_admin / member + 初始平台管理员账号

Revision ID: 20260921000001
Revises: 20260921000000
Create Date: 2026-09-21 00:00:01

数据迁移, 幂等: 已存在的角色 / 用户不重复插入。
管理员账号与密码来自配置 auth.bootstrap_admin_username / bootstrap_admin_password
(dev 默认 admin / admin123, prod 必须用环境变量 ADMIN_PASSWORD 注入), 首次登录后请改密码。
"""

from collections.abc import Sequence
from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

from app.modules.iam.domain.permissions import ALL_PERMISSIONS, ROLE_MEMBER, ROLE_PLATFORM_ADMIN
from app.platform.config import settings
from app.platform.security import hash_password

revision: str = "20260921000001"
down_revision: str | None = "20260921000000"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

roles = sa.table(
    "roles",
    sa.column("id", sa.Integer),
    sa.column("code", sa.String),
    sa.column("name", sa.String),
    sa.column("description", sa.String),
    sa.column("is_system", sa.Boolean),
    sa.column("created_at", sa.DateTime(timezone=True)),
    sa.column("updated_at", sa.DateTime(timezone=True)),
)
role_permissions = sa.table("role_permissions", sa.column("role_id", sa.Integer), sa.column("permission_code", sa.String))
users = sa.table(
    "users",
    sa.column("id", sa.Integer),
    sa.column("username", sa.String),
    sa.column("display_name", sa.String),
    sa.column("password_hash", sa.String),
    sa.column("is_active", sa.Boolean),
    sa.column("created_at", sa.DateTime(timezone=True)),
    sa.column("updated_at", sa.DateTime(timezone=True)),
)
user_roles = sa.table("user_roles", sa.column("user_id", sa.Integer), sa.column("role_id", sa.Integer))

SYSTEM_ROLES: tuple[tuple[str, str, str, list[str]], ...] = (
    (ROLE_PLATFORM_ADMIN, "平台管理员", "拥有全部权限(通配 *)", [ALL_PERMISSIONS]),
    (ROLE_MEMBER, "普通成员", "默认角色, 不带任何管理权限, 按需绑定", []),
)


def _role_id(conn: sa.Connection, code: str) -> int | None:
    value = conn.execute(sa.select(roles.c.id).where(roles.c.code == code)).scalar()
    return int(value) if value is not None else None


def _ensure_role(conn: sa.Connection, code: str, name: str, description: str, codes: list[str], now: datetime) -> int:
    existing = _role_id(conn, code)
    if existing is not None:
        return existing
    conn.execute(
        sa.insert(roles).values(
            code=code, name=name, description=description, is_system=True, created_at=now, updated_at=now
        )
    )
    role_id = _role_id(conn, code)
    if role_id is None:  # pragma: no cover
        raise RuntimeError(f"seed role {code!r} was not inserted")
    for permission_code in codes:
        conn.execute(sa.insert(role_permissions).values(role_id=role_id, permission_code=permission_code))
    return role_id


def upgrade() -> None:
    conn = op.get_bind()
    now = datetime.now(UTC)
    role_ids = {code: _ensure_role(conn, code, name, desc, perms, now) for code, name, desc, perms in SYSTEM_ROLES}

    username = settings.auth.bootstrap_admin_username
    if conn.execute(sa.select(users.c.id).where(users.c.username == username)).scalar() is not None:
        return
    conn.execute(
        sa.insert(users).values(
            username=username,
            display_name="平台管理员",
            password_hash=hash_password(settings.auth.bootstrap_admin_password),
            is_active=True,
            created_at=now,
            updated_at=now,
        )
    )
    user_id = conn.execute(sa.select(users.c.id).where(users.c.username == username)).scalar()
    conn.execute(sa.insert(user_roles).values(user_id=user_id, role_id=role_ids[ROLE_PLATFORM_ADMIN]))


def downgrade() -> None:
    conn = op.get_bind()
    username = settings.auth.bootstrap_admin_username
    conn.execute(sa.delete(users).where(users.c.username == username))
    conn.execute(sa.delete(roles).where(roles.c.code.in_([code for code, *_ in SYSTEM_ROLES])))
