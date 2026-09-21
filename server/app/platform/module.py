"""业务模块契约: 每个限界上下文导出一个 ``Module``, 由 modules/registry.py 统一挂载。

模块只需在自己的 ``__init__.py`` 里:
    MODULE = Module(name="orders", prefix="/orders", router=router, register_jobs=register_jobs)
平台层据此挂路由、登记定时任务; ORM 表与事件订阅随模块 import 自动注册。
"""

from collections.abc import Callable
from dataclasses import dataclass

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import APIRouter


@dataclass(frozen=True)
class Module:
    name: str
    prefix: str
    router: APIRouter
    register_jobs: Callable[[AsyncIOScheduler], None] | None = None
