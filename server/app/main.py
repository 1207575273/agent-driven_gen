"""FastAPI 应用入口: 组装中间件、异常处理、模块路由、定时任务、前端静态托管(含 SPA 兜底)。"""

import asyncio
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.responses import Response
from starlette.types import Scope

from app.api import build_api_router
from app.modules.registry import MODULES
from app.platform.config import settings
from app.platform.exceptions import register_exception_handlers
from app.platform.logging import configure_logging
from app.platform.middleware import request_id_middleware
from app.platform.migrate import run_migrations_to_head
from app.platform.scheduler import scheduler

API_VERSION = "v1"


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:  # pragma: no cover
    # 建表统一走 Alembic 迁移; env.py 自行 asyncio.run, 故放独立线程避免嵌套事件循环。
    await asyncio.to_thread(run_migrations_to_head)
    if settings.scheduler.enabled:
        for module in MODULES:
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


def create_app() -> FastAPI:
    configure_logging(settings.logging, sql_echo=settings.database.echo_sql)
    docs_url = "/docs" if settings.server.docs_enabled else None
    openapi_url = "/openapi.json" if settings.server.docs_enabled else None
    app = FastAPI(title=settings.server.name, lifespan=lifespan, docs_url=docs_url, openapi_url=openapi_url)
    register_exception_handlers(app)
    # 请求追踪: 每个请求绑定 request_id 贯穿日志 + 回写响应头(后添加者最外层, 包住整条链)。
    app.middleware("http")(request_id_middleware)
    # CORS: allow_origins=["*"] 与 allow_credentials 不可同真; 用 cookie 鉴权时改 allow_origin_regex。
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.server.cors_origins,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(build_api_router(), prefix=f"{settings.server.api_prefix}/{API_VERSION}")
    _mount_static(app)
    return app


def _mount_static(app: FastAPI) -> None:
    # 前端 pnpm build 输出到 server/static, 存在则由后端一并托管; 挂在 API 路由之后。
    static_dir = Path(__file__).resolve().parent.parent / "static"
    if static_dir.exists():  # pragma: no cover
        app.mount("/", SpaStaticFiles(directory=static_dir, html=True), name="static")


app = create_app()
