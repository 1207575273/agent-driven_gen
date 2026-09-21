"""迁移冒烟: 确认 Alembic upgrade head 能把空库建到位, 守住"启动即迁移"这条链。"""

import sqlite3
from pathlib import Path

import pytest

from app.platform.config import settings
from app.platform.migrate import run_migrations_to_head


def _table_names(db_path: Path) -> set[str]:
    con = sqlite3.connect(db_path)
    try:
        rows = con.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
    finally:
        con.close()
    return {row[0] for row in rows}


def test_should_create_order_tables_when_migrating_empty_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_path = tmp_path / "migrate.db"
    monkeypatch.setattr(settings.database, "url", f"sqlite+aiosqlite:///{db_path.as_posix()}")

    run_migrations_to_head()

    tables = _table_names(db_path)
    assert {"orders", "order_lines"} <= tables
    assert "alembic_version" in tables  # 走的是迁移路径, 有版本记录(区别于 create_all)
