"""模块注册表: 每个模块都被挂到 API, 定时任务按模块登记。"""

from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.main import app
from app.modules.registry import MODULES


def test_should_mount_every_module_router() -> None:
    paths = app.openapi()["paths"]

    for module in MODULES:
        assert f"/api/v1{module.prefix}" in paths


def test_should_register_module_jobs_into_scheduler() -> None:
    scheduler = AsyncIOScheduler()

    for module in MODULES:
        if module.register_jobs is not None:
            module.register_jobs(scheduler)

    assert [job.id for job in scheduler.get_jobs()] == ["orders.log_order_count"]
