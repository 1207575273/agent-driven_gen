"""配置服务测试: YAML 分 profile 深度合并、占位符、环境变量覆盖、热更 seam。"""

from pathlib import Path

import pytest

from app.platform.config import ConfigError, Settings, reload_settings, resolve_placeholders, settings


def _write_configs(directory: Path) -> None:
    (directory / "application.yaml").write_text(
        "server:\n  name: base\n  api_prefix: /api\n"
        "database:\n  url: sqlite+aiosqlite:///./common.db\n  echo_sql: false\n",
        encoding="utf-8",
    )
    (directory / "application-prod.yaml").write_text(
        "database:\n  url: ${DB_URL:sqlite+aiosqlite:///./prod.db}\nlogging:\n  level: ${LOG_LEVEL:WARNING}\n",
        encoding="utf-8",
    )


def test_should_load_test_profile_by_default_in_pytest() -> None:
    assert settings.profile == "test"
    assert settings.scheduler.enabled is False


def test_should_deep_merge_profile_over_common(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    _write_configs(tmp_path)
    monkeypatch.setenv("APP_CONFIG_DIR", str(tmp_path))
    monkeypatch.setenv("APP_PROFILE", "prod")

    loaded = Settings()

    # profile 覆盖了 database.url, 但 common 的 echo_sql 与 server 段保留
    assert loaded.profile == "prod"
    assert loaded.database.url == "sqlite+aiosqlite:///./prod.db"
    assert loaded.database.echo_sql is False
    assert loaded.server.name == "base"
    assert loaded.logging.level == "WARNING"


def test_should_resolve_placeholder_from_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    _write_configs(tmp_path)
    monkeypatch.setenv("APP_CONFIG_DIR", str(tmp_path))
    monkeypatch.setenv("APP_PROFILE", "prod")
    monkeypatch.setenv("DB_URL", "postgresql+asyncpg://u:p@db/app")

    assert Settings().database.url == "postgresql+asyncpg://u:p@db/app"


def test_should_let_env_var_override_yaml(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    _write_configs(tmp_path)
    monkeypatch.setenv("APP_CONFIG_DIR", str(tmp_path))
    monkeypatch.setenv("APP_PROFILE", "prod")
    monkeypatch.setenv("APP_DATABASE__URL", "sqlite+aiosqlite:///./env.db")

    assert Settings().database.url == "sqlite+aiosqlite:///./env.db"


def test_should_fall_back_to_defaults_when_profile_file_missing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _write_configs(tmp_path)
    monkeypatch.setenv("APP_CONFIG_DIR", str(tmp_path))
    monkeypatch.setenv("APP_PROFILE", "staging")

    loaded = Settings()

    assert loaded.profile == "staging"
    assert loaded.database.url == "sqlite+aiosqlite:///./common.db"


def test_should_raise_when_placeholder_has_no_value(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("NOT_SET_ANYWHERE", raising=False)

    with pytest.raises(ConfigError):
        resolve_placeholders({"key": "${NOT_SET_ANYWHERE}"})


def test_should_resolve_nested_placeholders_in_lists() -> None:
    resolved = resolve_placeholders({"origins": ["${X:a}", "${Y:b}"], "n": 1})

    assert resolved == {"origins": ["a", "b"], "n": 1}


def test_should_reload_settings_in_place() -> None:
    # 热更 seam: 原地更新同一单例对象(配置中心 watcher 的接入点)
    assert reload_settings() is settings
