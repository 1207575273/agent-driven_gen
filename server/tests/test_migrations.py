"""迁移冒烟: 空库 upgrade head 建出 iam 四张表, 种子迁移写入系统角色与初始管理员, 且幂等。"""

import sqlite3
from pathlib import Path

import pytest

from app.platform.config import settings
from app.platform.migrate import run_migrations_to_head


def _query(db_path: Path, sql: str) -> list[tuple[object, ...]]:
    con = sqlite3.connect(db_path)
    try:
        return con.execute(sql).fetchall()
    finally:
        con.close()


def test_should_create_iam_tables_and_seed_admin(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_path = tmp_path / "migrate.db"
    monkeypatch.setattr(settings.database, "url", f"sqlite+aiosqlite:///{db_path.as_posix()}")

    run_migrations_to_head()
    run_migrations_to_head()  # 再跑一次不报错、不重复插入

    tables = {row[0] for row in _query(db_path, "SELECT name FROM sqlite_master WHERE type='table'")}
    assert {"users", "roles", "role_permissions", "user_roles", "alembic_version"} <= tables
    assert _query(db_path, "SELECT code FROM roles ORDER BY code") == [("member",), ("platform_admin",)]
    assert _query(db_path, "SELECT permission_code FROM role_permissions") == [("*",)]
    assert _query(db_path, "SELECT username, is_active FROM users") == [(settings.auth.bootstrap_admin_username, 1)]
    assert _query(db_path, "SELECT COUNT(*) FROM user_roles") == [(1,)]
