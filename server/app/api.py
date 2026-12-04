"""API 聚合: 平台级路由(health)+ 注册表里各模块的路由, 集中一处挂载。"""

from fastapi import APIRouter

from app.modules.registry import MODULES
from app.platform import health
from app.platform.module import Module


def build_api_router(modules: tuple[Module, ...] = MODULES) -> APIRouter:
    api_router = APIRouter()
    api_router.include_router(health.router)
    for module in modules:
        api_router.include_router(module.router, prefix=module.prefix, tags=[module.name])
    return api_router
