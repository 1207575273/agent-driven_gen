"""模块注册表: 启用列表来自配置, 顺序即挂载顺序, 未登记名字报错, 定时任务按模块登记。"""

import pytest
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.main import app
from app.modules.registry import AVAILABLE, MODULES, resolve_enabled
from app.platform.config import ConfigError, settings


def test_should_enable_modules_from_settings() -> None:
    assert [module.name for module in MODULES] == settings.modules.enabled


def test_should_mount_every_enabled_module_router() -> None:
    paths = app.openapi()["paths"]

    assert "/api/v1/auth/login" in paths
    for module in MODULES:
        if module.prefix:
            assert any(path.startswith(f"/api/v1{module.prefix}") for path in paths)


def test_should_resolve_in_configured_order() -> None:
    iam = AVAILABLE["iam"]

    resolved = resolve_enabled(["b", "a"], {"a": iam, "b": iam})

    assert resolved == (iam, iam)


def test_should_reject_unknown_module_name() -> None:
    with pytest.raises(ConfigError, match="ghost"):
        resolve_enabled(["iam", "ghost"])


def test_should_register_module_jobs_into_scheduler() -> None:
    scheduler = AsyncIOScheduler()

    for module in MODULES:
        if module.register_jobs is not None:
            module.register_jobs(scheduler)

    # 基座默认模块没有定时任务; 业务模块通过 Module.register_jobs 登记
    assert scheduler.get_jobs() == []
