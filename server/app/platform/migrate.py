"""启动时迁移: 统一走 Alembic upgrade head, 不用 create_all。

create_all 只建"缺失的表", 不会 alter 已存在的表; 留着它会让人误以为迁移生效而实际漏迁移。
因此启动就走迁移路径, 让开发 / 生产与迁移历史始终一致。

Alembic 的 env.py 在 online 模式里自行 ``asyncio.run``, 在已有事件循环的 lifespan 里直接调
会报"不能嵌套"; 所以 lifespan 用 ``asyncio.to_thread(run_migrations_to_head)`` 放到独立线程执行。
"""

from pathlib import Path

from alembic import command
from alembic.config import Config

_SERVER_DIR = Path(__file__).resolve().parents[2]


def _alembic_config() -> Config:
    """构造指向本项目 alembic.ini / migrations 的绝对路径配置(不依赖调用时的 CWD)。"""
    # 应用已配置 JSONL 和审计级别, 内嵌迁移复用这些 handler。
    cfg = Config(str(_SERVER_DIR / "alembic.ini"), attributes={"configure_logger": False})
    cfg.set_main_option("script_location", str(_SERVER_DIR / "migrations"))
    return cfg


def run_migrations_to_head() -> None:
    command.upgrade(_alembic_config(), "head")
