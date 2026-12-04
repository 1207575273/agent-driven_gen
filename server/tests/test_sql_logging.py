from pathlib import Path

from sqlalchemy import text

from app.platform.config import LoggingSettings, settings
from app.platform.db import create_engine_from_url
from app.platform.logging import configure_logging


async def test_should_hide_bound_parameters_when_development_sql_logging_enabled(tmp_path: Path) -> None:
    cfg = LoggingSettings(dir=str(tmp_path), level="DEBUG")
    configure_logging(cfg, sql_echo=True)
    engine = create_engine_from_url("sqlite+aiosqlite:///:memory:")
    sentinel = "test-only-bound-parameter"
    try:
        async with engine.connect() as connection:
            assert await connection.scalar(text("SELECT :value"), {"value": sentinel}) == sentinel
        log_text = (tmp_path / cfg.json_file).read_text(encoding="utf-8")
        assert "SELECT ?" in log_text
        assert sentinel not in log_text
    finally:
        await engine.dispose()
        configure_logging(settings.logging, sql_echo=settings.database.echo_sql)
