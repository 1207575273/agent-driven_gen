"""FastAPI 应用入口: 组装中间件、异常处理、模块路由、定时任务、前端静态托管(含 SPA 兜底)。"""

import asyncio
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager, nullcontext
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.responses import Response
from starlette.routing import Match, Route
from starlette.types import ASGIApp, Receive, Scope, Send

from app.api import build_api_router
from app.modules.mcp.domain.policy import MCP_PATH
from app.modules.registry import resolve_enabled
from app.platform.config import settings
from app.platform.exceptions import register_exception_handlers
from app.platform.logging import configure_logging
from app.platform.middleware import request_id_middleware
from app.platform.migrate import run_migrations_to_head
from app.platform.module import Module
from app.platform.scheduler import scheduler

API_VERSION = "v1"


@asynccontextmanager
async def lifespan(modules: tuple[Module, ...]) -> AsyncGenerator[None, None]:  # pragma: no cover
    # 建表统一走 Alembic 迁移; env.py 自行 asyncio.run, 故放独立线程避免嵌套事件循环。
    await asyncio.to_thread(run_migrations_to_head)
    if settings.scheduler.enabled:
        for module in modules:
            if module.register_jobs is not None:
                module.register_jobs(scheduler)
        scheduler.start()
    try:
        yield
    finally:
        if scheduler.running:
            scheduler.shutdown(wait=False)


class SpaStaticFiles(StaticFiles):
    """SPA 兜底: 找不到文件(404)时回 index.html, 让前端路由接管深链刷新。"""

    async def get_response(self, path: str, scope: Scope) -> Response:
        try:
            return await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            if exc.status_code == 404:
                return await super().get_response("index.html", scope)
            raise


class ReservedPath:
    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        await Response(status_code=404)(scope, receive, send)


class RestCORSMiddleware(CORSMiddleware):
    def __init__(self, app: ASGIApp, reserved: tuple[Route, ...]) -> None:
        super().__init__(app, allow_origins=settings.server.cors_origins, allow_methods=["*"], allow_headers=["*"])
        self.reserved = reserved

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        # 预检同样要交给保留地址处理, 避免 REST 的跨域配置放行 MCP。
        if any(route.matches(scope)[0] == Match.FULL for route in self.reserved):
            await self.app(scope, receive, send)
            return
        await super().__call__(scope, receive, send)


def create_app() -> FastAPI:
    configure_logging(settings.logging, sql_echo=settings.database.echo_sql)
    docs_url = "/docs" if settings.server.docs_enabled else None
    openapi_url = "/openapi.json" if settings.server.docs_enabled else None
    modules = resolve_enabled(settings.modules.enabled)
    runtime = None
    if "mcp" in settings.modules.enabled:
        from app.modules.mcp.interface.transport import McpRuntime

        runtime = McpRuntime(settings, modules)

    @asynccontextmanager
    async def app_lifespan(_: FastAPI) -> AsyncGenerator[None, None]:
        async with lifespan(modules), runtime.manager.run() if runtime else nullcontext():
            yield

    app = FastAPI(title=settings.server.name, lifespan=app_lifespan, docs_url=docs_url, openapi_url=openapi_url)
    app.state.modules = modules
    missing = ReservedPath()
    reserved = (
        Route(MCP_PATH, runtime or missing, include_in_schema=False),
        Route(f"{MCP_PATH}/", missing, include_in_schema=False),
    )
    app.router.routes.extend(reserved)
    register_exception_handlers(app)
    # 请求追踪: 每个请求绑定 request_id 贯穿日志 + 回写响应头(后添加者最外层, 包住整条链)。
    app.middleware("http")(request_id_middleware)
    app.add_middleware(RestCORSMiddleware, reserved=reserved)
    app.include_router(build_api_router(modules), prefix=f"{settings.server.api_prefix}/{API_VERSION}")
    _mount_static(app)
    return app


def _mount_static(app: FastAPI) -> None:
    # 前端 pnpm build 输出到 server/static, 存在则由后端一并托管; 挂在 API 路由之后。
    static_dir = Path(__file__).resolve().parent.parent / "static"
    if static_dir.exists():  # pragma: no cover
        app.mount("/", SpaStaticFiles(directory=static_dir, html=True), name="static")


app = create_app()
