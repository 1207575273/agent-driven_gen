"""每个应用拥有一个无状态 SDK manager。身份和事务仅在单次 POST 内可见。"""

import asyncio
import json
from collections import Counter
from collections.abc import Sequence
from contextvars import ContextVar
from dataclasses import dataclass
from time import monotonic

import structlog
from mcp import MCPError
from mcp.server.context import ServerRequestContext
from mcp.server.lowlevel.server import Server
from mcp.server.streamable_http_manager import StreamableHTTPSessionManager
from mcp.server.transport_security import TransportSecuritySettings
from mcp_types import (
    INTERNAL_ERROR,
    INVALID_PARAMS,
    CallToolRequestParams,
    CallToolResult,
    ListToolsResult,
    PaginatedRequestParams,
    TextContent,
    Tool,
    ToolAnnotations,
)
from pydantic import ValidationError
from starlette.datastructures import Headers
from starlette.requests import ClientDisconnect, Request
from starlette.responses import Response
from starlette.types import Receive, Scope, Send

from app.modules.iam.application.current_user import require_active_user
from app.modules.iam.domain.model import User
from app.modules.iam.infrastructure.repository import SqlAlchemyUserRepository
from app.modules.mcp.application.catalog import ToolCatalog
from app.modules.mcp.domain.policy import (
    MAX_BODY_BYTES,
    REQUESTS_PER_MINUTE,
    TOOL_TIMEOUT_SECONDS,
    WINDOW_SECONDS,
    validate_config,
)
from app.modules.mcp.infrastructure.credentials import verify_token
from app.modules.mcp.interface.protocol import bounded_body, replay_body, version_error
from app.platform.config import ConfigError, Settings
from app.platform.exceptions import AppError, UnauthorizedError
from app.platform.module import Module
from app.platform.uow import UnitOfWork

log = structlog.get_logger(__name__)


@dataclass(frozen=True)
class RequestAccess:
    user: User
    uow: UnitOfWork


class McpRuntime:
    def __init__(self, config: Settings, modules: Sequence[Module]) -> None:
        if not any(module.name == "iam" for module in modules):
            raise ConfigError("启用 MCP 需要同时启用 iam 模块")
        url = validate_config(config)
        self._config = config.model_copy(deep=True)
        self._catalog = ToolCatalog(tool for module in modules for tool in module.read_tools)
        self._access: ContextVar[RequestAccess] = ContextVar("mcp_request_access")
        self._counts: Counter[int] = Counter()
        self._window_end = monotonic() + WINDOW_SECONDS
        self._host = url.netloc
        self._origin = f"{url.scheme}://{url.netloc}"
        server = Server[dict[str, object]](
            config.server.name, on_list_tools=self._list_tools, on_call_tool=self._call_tool
        )
        self.manager = StreamableHTTPSessionManager(
            server,
            json_response=True,
            stateless=True,
            max_request_body_size=MAX_BODY_BYTES,
            security_settings=TransportSecuritySettings(allowed_hosts=[url.netloc], allowed_origins=[self._origin]),
        )

    def _rate_limited(self, user_id: int) -> bool:
        now = monotonic()
        if now >= self._window_end:
            self._counts.clear()
            self._window_end = now + WINDOW_SECONDS
        self._counts[user_id] += 1
        return self._counts[user_id] > REQUESTS_PER_MINUTE

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        headers = Headers(scope=scope)
        # 先检查来源再打开数据库会话, 同时消除重复头和空 Origin 的歧义。
        if headers.getlist("host") != [self._host]:
            await Response(status_code=421)(scope, receive, send)
            return
        if headers.getlist("origin") not in ([], [self._origin]):
            await Response(status_code=403)(scope, receive, send)
            return
        if scope["method"] != "POST":
            await Response(status_code=405, headers={"Allow": "POST"})(scope, receive, send)
            return
        scheme, _, token = headers.get("authorization", "").partition(" ")
        if len(headers.getlist("authorization")) != 1 or scheme.lower() != "bearer" or not token:
            raise UnauthorizedError("需要 MCP Bearer 凭证")
        credential = verify_token(self._config, token)
        try:
            body = await bounded_body(Request(scope, receive))
        except ClientDisconnect:
            return
        if body is None:
            await Response(status_code=413)(scope, receive, send)
            return
        async with UnitOfWork() as uow:
            user = await require_active_user(SqlAlchemyUserRepository(uow.session), credential.user_id)
            credential.require_account(self._config, user)
            if self._rate_limited(user.id):
                await Response(status_code=429)(scope, receive, send)
                return
            if rejection := version_error(headers, body):
                await rejection(scope, receive, send)
                return
            access_token = self._access.set(RequestAccess(user, uow))
            try:
                await self.manager.handle_request(scope, replay_body(body, receive), send)
            finally:
                self._access.reset(access_token)

    async def _list_tools(
        self, ctx: ServerRequestContext[dict[str, object]], params: PaginatedRequestParams | None
    ) -> ListToolsResult:
        visible = self._catalog.list_visible(self._access.get().user)
        return ListToolsResult(
            tools=[
                Tool(
                    name=tool.name,
                    description=tool.description,
                    input_schema=tool.input_model.model_json_schema(),
                    output_schema=tool.output_model.model_json_schema(mode="serialization"),
                    annotations=ToolAnnotations(read_only_hint=True),
                )
                for tool in visible
            ],
            ttl_ms=0,
            cache_scope="private",
        )

    async def _call_tool(
        self, ctx: ServerRequestContext[dict[str, object]], params: CallToolRequestParams
    ) -> CallToolResult:
        access = self._access.get()
        tool = self._catalog.lookup(access.user, params.name)
        user_id = access.user.id
        start = monotonic()
        if tool is None:
            log.info(
                "mcp_tool_call",
                user_id=user_id,
                tool=self._catalog.registered_name(params.name),
                result="unavailable",
                duration_ms=0,
            )
            raise MCPError(INVALID_PARAMS, "工具不可用")
        outcome = "error"
        try:
            async with asyncio.timeout(TOOL_TIMEOUT_SECONDS):
                result = await tool.invoke_json(access.uow, params.arguments or {})
                response = CallToolResult(content=[TextContent(text=result)], structured_content=json.loads(result))
            outcome = "ok"
            return response
        except (ValidationError, AppError):
            return CallToolResult(content=[TextContent(text="工具参数无效或业务请求被拒绝")], is_error=True)
        except TimeoutError:
            outcome = "timeout"
            return CallToolResult(content=[TextContent(text="工具执行超时")], is_error=True)
        except Exception:
            # SDK 可能记录原始异常和局部变量, 在传输边界统一脱敏。
            raise MCPError(INTERNAL_ERROR, "工具执行失败") from None
        finally:
            log.info(
                "mcp_tool_call",
                user_id=user_id,
                tool=tool.name,
                result=outcome,
                duration_ms=round((monotonic() - start) * 1000),
            )
