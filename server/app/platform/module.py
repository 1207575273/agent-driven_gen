"""业务模块契约: 每个限界上下文导出一个 ``Module``, 由 modules/registry.py 统一挂载。

模块只需在自己的 ``__init__.py`` 里:
    MODULE = Module(name="orders", prefix="/orders", router=router, permissions=PERMISSIONS)
平台层据此挂路由、登记定时任务; 权限码由模块自己声明(``resource:action``), iam 模块汇总成目录供角色绑定。
"""

from collections.abc import Callable
from dataclasses import dataclass

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import APIRouter

from app.platform.read_tool import ReadTool


@dataclass(frozen=True)
class PermissionDef:
    """一个权限码: ``resource:action`` 形式, 如 ``user:read``; ``*`` 表示全部权限。"""

    code: str
    description: str


@dataclass(frozen=True)
class Module:
    name: str
    prefix: str
    router: APIRouter
    register_jobs: Callable[[AsyncIOScheduler], None] | None = None
    permissions: tuple[PermissionDef, ...] = ()
    read_tools: tuple[ReadTool, ...] = ()
