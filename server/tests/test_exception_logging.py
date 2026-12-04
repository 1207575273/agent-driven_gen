import json
import logging
from pathlib import Path

from app.platform.config import LoggingSettings, settings
from app.platform.logging import configure_logging


def _fail_with_request_context(request_secret: str) -> None:
    if request_secret:
        raise RuntimeError("test-only-operation-failed")


def test_should_omit_locals_when_unhandled_exception_is_logged(tmp_path: Path) -> None:
    cfg = LoggingSettings(dir=str(tmp_path))
    configure_logging(cfg)
    marker = "test-only-request-secret"
    try:
        try:
            _fail_with_request_context(marker)
        except RuntimeError:
            logging.getLogger(__name__).exception("request_failed")
        log_text = (tmp_path / cfg.json_file).read_text(encoding="utf-8")
        entry = json.loads(log_text)
        assert entry["message"] == "request_failed"
        assert "test-only-operation-failed" in log_text
        if marker in log_text:
            raise AssertionError("exception log must not include local request data")
    finally:
        configure_logging(settings.logging, sql_echo=settings.database.echo_sql)
