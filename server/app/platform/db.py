"""数据库基础设施: 引擎、会话工厂、声明式 Base、通用 mixin。

- ORM 选 SQLAlchemy 2.0(``Mapped[]`` 声明式风格, 对 mypy strict 友好), 实体只声明一次字段。
- ``Base.metadata`` 带统一命名规范(索引 / 约束名可预期, 迁移 diff 干净)。
- 默认 SQLite(WAL); 只换 ``database.url`` 即可切 PostgreSQL(asyncpg)。
- **0 物理外键**: 表之间不建 FK 约束, 关联在 ORM relationship 里用 ``foreign()`` 声明, 关联列建索引,
  删父记录前由应用层显式检查子记录。所有写操作都经应用服务, 完整性由代码路径保证。
- 事务边界不在这里, 在 platform/uow.UnitOfWork。
"""

from datetime import datetime
from pathlib import Path
from typing import Any

from sqlalchemy import DateTime, MetaData, event
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.platform.config import settings
from app.platform.time import utcnow

NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING_CONVENTION)


class TimestampMixin:
    """审计时间戳: 创建 / 更新时间由服务端打, 不进入入参契约。"""

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )


def is_sqlite(url: str) -> bool:
    return url.startswith("sqlite")


def _ensure_sqlite_parent_dir(url: str) -> None:
    """SQLite 只会建文件不会建目录: 各 profile 的 ./data/<profile>.db 首次启动时先把 data/ 建出来。"""
    path_part = url.split("///", 1)[1] if "///" in url else ""
    if not path_part or path_part.startswith(":memory:"):
        return
    Path(path_part).expanduser().parent.mkdir(parents=True, exist_ok=True)


def create_engine_from_url(url: str) -> AsyncEngine:
    if is_sqlite(url):
        _ensure_sqlite_parent_dir(url)
    connect_args: dict[str, Any] = {"check_same_thread": False} if is_sqlite(url) else {}
    # SQL 回显由 platform/logging.configure_logging 控制(避免 echo 额外挂 handler 造成双写)
    engine = create_async_engine(url, echo=False, hide_parameters=True, connect_args=connect_args)
    if is_sqlite(url):

        @event.listens_for(engine.sync_engine, "connect")
        def _set_sqlite_pragma(dbapi_connection: Any, connection_record: Any) -> None:  # pragma: no cover
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA journal_mode=WAL")
            cursor.close()

    return engine


engine: AsyncEngine = create_engine_from_url(settings.database.url)
async_session_factory: async_sessionmaker[AsyncSession] = async_sessionmaker(engine, expire_on_commit=False)
