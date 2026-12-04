"""在 SDK 选择传输版本前检查请求大小和本服务允许的版本。"""

from mcp.shared.inbound import MCP_PROTOCOL_VERSION_HEADER, unsupported_protocol_version_rejection
from mcp_types import (
    HEADER_MISMATCH,
    PROTOCOL_VERSION_META_KEY,
    ErrorData,
    JSONRPCError,
    JSONRPCNotification,
    JSONRPCRequest,
)
from mcp_types.jsonrpc import jsonrpc_message_adapter
from pydantic import ValidationError
from starlette.datastructures import Headers
from starlette.requests import Request
from starlette.responses import Response
from starlette.types import Message, Receive

from app.modules.mcp.domain.policy import MAX_BODY_BYTES, PROTOCOL_VERSION


async def bounded_body(request: Request) -> bytes | None:
    try:
        declared_size = int(request.headers.get("content-length", "0"))
    except ValueError:
        declared_size = 0  # 长度不可用时按实际字节计数。
    if declared_size > MAX_BODY_BYTES:
        return None
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_BODY_BYTES:
            return None
        body.extend(chunk)
    return bytes(body)


def replay_body(body: bytes, receive: Receive) -> Receive:
    sent = False

    async def replay() -> Message:
        nonlocal sent
        if sent:
            return await receive()
        sent = True
        return {"type": "http.request", "body": body, "more_body": False}

    return replay


def version_error(headers: Headers, body: bytes) -> Response | None:
    versions = headers.getlist(MCP_PROTOCOL_VERSION_HEADER)
    try:
        message = jsonrpc_message_adapter.validate_json(body)
    except ValidationError:
        message = None  # 正常版本的格式错误交给 SDK 处理。
    request_id = message.id if isinstance(message, JSONRPCRequest) else None
    params = message.params if isinstance(message, JSONRPCRequest | JSONRPCNotification) else None
    meta = (params or {}).get("_meta")
    body_version = meta.get(PROTOCOL_VERSION_META_KEY) if isinstance(meta, dict) else None
    if len(versions) != 1 or (
        isinstance(meta, dict) and PROTOCOL_VERSION_META_KEY in meta and body_version != versions[0]
    ):
        error = ErrorData(code=HEADER_MISMATCH, message="MCP 协议版本头缺失、重复或与请求体不一致")
    elif rejection := unsupported_protocol_version_rejection(versions[0], (PROTOCOL_VERSION,)):
        error = ErrorData(code=rejection.code, message=rejection.message, data=rejection.data)
    else:
        return None
    reply = JSONRPCError(jsonrpc="2.0", id=request_id, error=error)
    return Response(reply.model_dump_json(exclude_unset=True), status_code=400, media_type="application/json")
