import json
import logging
from collections.abc import AsyncIterator, Mapping
from contextlib import asynccontextmanager
from datetime import timedelta
from pathlib import Path

import httpx2
import pytest
from fastapi import APIRouter, FastAPI
from httpx import ASGITransport, AsyncClient, Response
from mcp import Client, MCPError
from mcp.client.streamable_http import streamable_http_client
from pydantic import BaseModel, SecretStr
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from app.main import create_app
from app.modules.mcp.domain.policy import REQUESTS_PER_MINUTE
from app.modules.mcp.interface.issue_token import issue_for_user
from app.modules.registry import AVAILABLE
from app.platform import db
from app.platform.config import ConfigError, McpSettings, settings
from app.platform.module import Module, PermissionDef
from app.platform.read_tool import define_read_tool
from app.platform.security import create_access_token
from app.platform.time import utcnow
from app.platform.uow import UnitOfWork
from conftest import SeededUsers

BASE = "http://127.0.0.1:8901"
URL = f"{BASE}/mcp"
VERSION = "2026-07-28"
TOOL = "iam_list_roles"


@pytest.fixture
def enabled_app(monkeypatch: pytest.MonkeyPatch, session_factory: async_sessionmaker[AsyncSession]) -> FastAPI:
    monkeypatch.setattr(settings.modules, "enabled", ["iam", "mcp"])
    monkeypatch.setattr(settings, "mcp", McpSettings(audience=URL, signing_secret=SecretStr("mcp-test-only-" * 4)))
    monkeypatch.setattr(db, "async_session_factory", session_factory)
    monkeypatch.setattr("app.main.run_migrations_to_head", lambda: None)
    return create_app()


@asynccontextmanager
async def running_http(enabled_app: FastAPI) -> AsyncIterator[AsyncClient]:
    async with (
        enabled_app.router.lifespan_context(enabled_app),
        AsyncClient(transport=ASGITransport(app=enabled_app), base_url=BASE) as client,
    ):
        yield client


async def rpc(
    http: AsyncClient,
    method: str,
    token: str = "",
    *,
    name: str = "",
    arguments: Mapping[str, object] | None = None,
    overrides: dict[str, str] | None = None,
    body_version: str = VERSION,
) -> Response:
    headers = {"Accept": "application/json, text/event-stream", "MCP-Protocol-Version": VERSION, "Mcp-Method": method}
    params: dict[str, object] = {
        "_meta": {
            "io.modelcontextprotocol/protocolVersion": body_version,
            "io.modelcontextprotocol/clientCapabilities": {},
            "io.modelcontextprotocol/clientInfo": {"name": "test-client", "version": "1"},
        }
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if name:
        headers["Mcp-Name"] = name
        params.update(name=name, arguments=arguments or {})
    return await http.post(
        "/mcp",
        headers=headers | (overrides or {}),
        json={"jsonrpc": "2.0", "id": 7, "method": method, "params": params},
    )


async def test_should_require_dedicated_bearer_for_every_method(enabled_app: FastAPI, seeded: SeededUsers) -> None:
    async with running_http(enabled_app) as http:
        other = settings.model_copy(
            update={"mcp": settings.mcp.model_copy(update={"audience": "https://other.test/mcp"})}
        )
        for method in ("server/discover", "tools/list", "tools/call"):
            for token in (
                "",
                "bad",
                create_access_token(str(seeded.admin_id)),
                await issue_for_user(other, seeded.admin_id),
            ):
                denied = await rpc(http, method, token)
                assert denied.status_code == 401 and denied.headers["www-authenticate"] == "Bearer"
        mcp_token = await issue_for_user(settings, seeded.admin_id)
        assert (await http.get("/api/v1/roles", headers={"Authorization": f"Bearer {mcp_token}"})).status_code == 401


async def test_should_discover_list_and_return_rest_page(
    enabled_app: FastAPI, seeded: SeededUsers, admin_client: AsyncClient
) -> None:
    async with running_http(enabled_app) as http:
        token = await issue_for_user(settings, seeded.admin_id)
        discover = (await rpc(http, "server/discover", token)).json()["result"]
        assert discover["supportedVersions"] == [VERSION] and "tools" in discover["capabilities"]
        listed = (await rpc(http, "tools/list", token)).json()["result"]
        assert (listed["cacheScope"], listed["ttlMs"]) == ("private", 0)
        assert [tool["name"] for tool in listed["tools"]] == [TOOL]
        assert listed["tools"][0]["annotations"]["readOnlyHint"]
        query = {"limit": 1, "offset": 1, "sort": "code", "order": "desc", "is_system": True}
        page = (await admin_client.get("/api/v1/roles?limit=1&offset=1&sort=code&order=desc&is_system=true")).json()
        assert page["total"] == 2 and len(page["items"]) == 1
        result = (await rpc(http, "tools/call", token, name=TOOL, arguments=query)).json()["result"]
        assert result["structuredContent"] == json.loads(result["content"][0]["text"]) == page


async def test_should_hide_unavailable_tools_and_recheck_grants(
    enabled_app: FastAPI, seeded: SeededUsers, admin_client: AsyncClient
) -> None:
    async with running_http(enabled_app) as http:
        token = await issue_for_user(settings, seeded.member_id)
        assert (await rpc(http, "tools/list", token)).json()["result"]["tools"] == []
        unknown = (await rpc(http, "tools/call", token, name="unpublished_tool")).json()["error"]
        denied = (await rpc(http, "tools/call", token, name=TOOL)).json()["error"]
        assert denied == unknown and denied["code"] == -32602 and "unpublished_tool" not in str(unknown)
        path = f"/api/v1/users/{seeded.member_id}/roles"
        assert (await admin_client.post(path, json={"role_codes": ["platform_admin"]})).is_success
        assert (await rpc(http, "tools/call", token, name=TOOL)).json()["result"]["structuredContent"]["total"] == 2
        assert (await admin_client.post(path, json={"role_codes": ["member"]})).is_success
        assert (await rpc(http, "tools/call", token, name=TOOL)).json()["error"] == denied
        assert (
            await admin_client.post(f"/api/v1/users/{seeded.member_id}/update", json={"is_active": False})
        ).is_success
        assert (await rpc(http, "tools/list", token)).status_code == 401


async def test_should_reject_prior_credential_when_password_changes(
    enabled_app: FastAPI, seeded: SeededUsers, admin_client: AsyncClient
) -> None:
    async with running_http(enabled_app) as http:
        token = await issue_for_user(settings, seeded.member_id)
        changed = await admin_client.post(
            f"/api/v1/users/{seeded.member_id}/update", json={"password": "test-only-password"}
        )
        assert changed.is_success
        assert (await rpc(http, "tools/list", token)).status_code == 401


async def test_should_sanitize_invalid_tool_arguments(enabled_app: FastAPI, seeded: SeededUsers) -> None:
    async with running_http(enabled_app) as http:
        token = await issue_for_user(settings, seeded.admin_id)
        for arguments in (
            {"limit": 0},
            {"sort": "secret-data"},
            {"extra": "secret-data"},
            {"limit": "1"},
            {"limit": True},
        ):
            response = await rpc(http, "tools/call", token, name=TOOL, arguments=arguments)
            assert response.json()["result"]["isError"] is True and "secret-data" not in response.text


async def test_should_read_complete_body_before_db_checkout(
    enabled_app: FastAPI, seeded: SeededUsers, engine: AsyncEngine
) -> None:
    async with running_http(enabled_app) as http:
        token = await issue_for_user(settings, seeded.admin_id)
        checkouts: list[bool] = []

        def checked_out(*args: object) -> None:
            checkouts.append(True)

        async def oversized_chunks() -> AsyncIterator[bytes]:
            yield b" " * 32768
            assert not checkouts
            yield b" " * 32769

        headers = {
            "Authorization": f"Bearer {token}",
            "MCP-Protocol-Version": VERSION,
            "Content-Type": "application/json",
        }
        event.listen(engine.sync_engine, "checkout", checked_out)
        try:
            response = await http.post("/mcp", content=oversized_chunks(), headers=headers)
            assert response.status_code == 413
            assert not checkouts
        finally:
            event.remove(engine.sync_engine, "checkout", checked_out)


async def test_should_reject_missing_version_header(enabled_app: FastAPI, seeded: SeededUsers) -> None:
    async with running_http(enabled_app) as http:
        token = await issue_for_user(settings, seeded.admin_id)
        headers = {
            "Authorization": f"Bearer {token}",
            "Accept": "application/json, text/event-stream",
            "Mcp-Method": "tools/list",
        }
        meta = {"io.modelcontextprotocol/protocolVersion": VERSION, "io.modelcontextprotocol/clientCapabilities": {}}
        reply = await http.post(
            "/mcp", headers=headers, json={"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {"_meta": meta}}
        )
        assert reply.status_code == 400 and reply.json()["error"]["code"] == -32020


async def test_should_reject_invalid_headers_methods_and_large_body(enabled_app: FastAPI, seeded: SeededUsers) -> None:
    async with running_http(enabled_app) as http:
        token = await issue_for_user(settings, seeded.admin_id)
        for headers, status in (
            ({"Host": "other.test"}, 421),
            ({"Origin": "https://other.test"}, 403),
            ({"Origin": "null"}, 403),
        ):
            response = await rpc(http, "tools/list", token, overrides=headers)
            assert response.status_code == status and "access-control-allow-origin" not in response.headers
        assert (await rpc(http, "tools/list", token, overrides={"Origin": BASE})).is_success
        for headers in (
            {"Mcp-Method": "tools/list"},
            {"Mcp-Name": "another_tool"},
            {"MCP-Protocol-Version": "2099-01-01"},
        ):
            response = await rpc(http, "tools/call", token, name=TOOL, overrides=headers)
            assert response.is_client_error and "error" in response.json()
        assert (await rpc(http, "tools/call", token, name=TOOL, arguments={"q": "x" * 65536})).status_code == 413
        preflight = {"Origin": "https://other.test", "Access-Control-Request-Method": "POST"}
        assert (await http.options("/mcp", headers=preflight)).status_code == 403
        for method in ("GET", "HEAD", "DELETE", "PUT"):
            assert (await http.request(method, "/mcp")).status_code == 405
            assert (await http.request(method, "/mcp/")).status_code == 404


@pytest.mark.parametrize(
    ("header", "body", "code"),
    [("2025-11-25", VERSION, -32020), ("2025-11-25", "2025-11-25", -32022), ("2099-01-01", "2099-01-01", -32022)],
)
async def test_should_report_only_supported_versions(
    enabled_app: FastAPI, seeded: SeededUsers, header: str, body: str, code: int
) -> None:
    async with running_http(enabled_app) as http:
        token = await issue_for_user(settings, seeded.admin_id)
        response = await rpc(http, "tools/list", token, overrides={"MCP-Protocol-Version": header}, body_version=body)
        assert response.status_code == 400
        error = response.json()["error"]
        assert error["code"] == code
        if code == -32022:
            assert error["data"]["supported"] == [VERSION]


async def test_should_limit_each_verified_subject_independently(
    enabled_app: FastAPI, seeded: SeededUsers, admin_client: AsyncClient
) -> None:
    async with running_http(enabled_app) as http:
        token = await issue_for_user(settings, seeded.member_id)
        for _ in range(REQUESTS_PER_MINUTE):
            assert (await rpc(http, "tools/list", token)).is_success
        assert (await rpc(http, "tools/list", await issue_for_user(settings, seeded.member_id))).status_code == 429
        assert (await rpc(http, "tools/list", await issue_for_user(settings, seeded.admin_id))).is_success
        assert (
            await admin_client.post(f"/api/v1/users/{seeded.member_id}/update", json={"is_active": False})
        ).is_success
        assert (await rpc(http, "tools/list", token)).status_code == 401


async def test_should_publish_an_enabled_modules_tool_without_route_changes(
    enabled_app: FastAPI, seeded: SeededUsers, monkeypatch: pytest.MonkeyPatch
) -> None:
    async with running_http(enabled_app) as http:

        class Sample(BaseModel):
            value: int

        class InternalSample(Sample):
            internal_note: str

        async def sample(uow: UnitOfWork, query: Sample) -> Sample:
            if query.value < 0:
                raise MCPError(-32602, "test-only-internal-message")
            return InternalSample(value=query.value + 1, internal_note="内部字段")

        tool = define_read_tool(
            name="sample_read",
            description="测试工具",
            permission="sample:read",
            input_model=Sample,
            output_model=Sample,
            handler=sample,
        )
        module = Module(
            "sample", "", APIRouter(), permissions=(PermissionDef("sample:read", "测试权限"),), read_tools=(tool,)
        )
        monkeypatch.setitem(AVAILABLE, module.name, module)
        token = await issue_for_user(settings, seeded.admin_id)
        assert (await rpc(http, "tools/call", token, name=tool.name)).json()["error"]["code"] == -32602
        monkeypatch.setattr(settings.modules, "enabled", ["iam", "mcp", module.name])
        extended = create_app()
        async with running_http(extended) as second:
            assert [entry["name"] for entry in (await rpc(second, "tools/list", token)).json()["result"]["tools"]] == [
                TOOL,
                tool.name,
            ]
            result = (await rpc(second, "tools/call", token, name=tool.name, arguments={"value": 1})).json()["result"]
            assert result["structuredContent"] == json.loads(result["content"][0]["text"]) == {"value": 2}
            failed = await rpc(second, "tools/call", token, name=tool.name, arguments={"value": -1})
            assert failed.json()["error"]["code"] == -32603 and "test-only-internal-message" not in failed.text
            headers = {"Authorization": f"Bearer {create_access_token(str(seeded.admin_id))}"}
            endpoint = "/api/v1/permissions"
            assert "sample:read" in (await second.get(endpoint, headers=headers)).text
            assert "sample:read" not in (await http.get(endpoint, headers=headers)).text
        monkeypatch.setattr(settings.modules, "enabled", ["iam", "mcp", module.name, module.name])
        with pytest.raises(ConfigError, match=tool.name):
            create_app()


async def test_should_audit_only_registered_tool_names_when_access_is_denied(
    enabled_app: FastAPI, seeded: SeededUsers, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.INFO, logger="app.modules.mcp.interface.transport")
    async with running_http(enabled_app) as http:
        token = await issue_for_user(settings, seeded.member_id)
        denied = await rpc(http, "tools/call", token, name=TOOL)
        unknown = await rpc(http, "tools/call", token, name="unregistered_test_name")
    assert denied.status_code == unknown.status_code == 400
    assert denied.json() == unknown.json()
    assert denied.json()["error"]["code"] == -32602
    calls = [
        record.msg
        for record in caplog.records
        if isinstance(record.msg, dict) and record.msg.get("event") == "mcp_tool_call"
    ]
    assert [row["tool"] for row in calls] == [TOOL, None]
    assert all(row["user_id"] == seeded.member_id and row["result"] == "unavailable" for row in calls)
    assert "unregistered_test_name" not in caplog.text


async def test_should_recheck_expiry_after_loading_the_account(
    enabled_app: FastAPI, seeded: SeededUsers, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    clock = utcnow().replace(microsecond=0)
    monkeypatch.setattr("app.modules.mcp.infrastructure.credentials.utcnow", lambda: clock)

    def reach_expiry(*args: object) -> None:
        nonlocal clock
        clock += timedelta(minutes=1)

    async with running_http(enabled_app) as http:
        token = await issue_for_user(settings, seeded.admin_id, minutes=1)
        assert (await rpc(http, "tools/list", token)).is_success
        event.listen(engine.sync_engine, "after_cursor_execute", reach_expiry, once=True)
        try:
            denied = await rpc(http, "tools/list", token)
        finally:
            event.remove(engine.sync_engine, "after_cursor_execute", reach_expiry)
    assert denied.status_code == 401 and denied.headers["www-authenticate"] == "Bearer"


async def test_should_preserve_jsonl_audit_after_real_startup_migrations(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db_url = f"sqlite+aiosqlite:///{(tmp_path / 'audit.db').as_posix()}"
    monkeypatch.setattr(settings.database, "url", db_url)
    monkeypatch.setattr(settings.logging, "dir", str(tmp_path))
    monkeypatch.setattr(settings.logging, "level", "INFO")
    monkeypatch.setattr(settings.modules, "enabled", ["iam", "mcp"])
    monkeypatch.setattr(settings, "mcp", McpSettings(audience=URL, signing_secret=SecretStr("audit-test-key-" * 3)))
    engine = db.create_engine_from_url(db_url)
    monkeypatch.setattr(db, "async_session_factory", async_sessionmaker(engine, expire_on_commit=False))
    root = logging.getLogger()
    monkeypatch.setattr(root, "handlers", [])
    monkeypatch.setattr(root, "level", root.level)
    application = create_app()
    app_handlers = tuple(root.handlers)
    log_path = tmp_path / settings.logging.json_file
    term = "audit-test-input-sentinel"
    try:
        logging.getLogger(__name__).info("before_startup_migrations")
        async with running_http(application) as http:
            # 唯一账号由这次真实迁移写入空库, 签发与调用都经过同一个临时库。
            token = await issue_for_user(settings, 1)
            response = await rpc(http, "tools/call", token, name=TOOL, arguments={"q": term})
            assert response.json()["result"]["structuredContent"]["total"] == 0
        text = log_path.read_text(encoding="utf-8")
        rows = [json.loads(line) for line in text.splitlines()]
        assert any(row["message"] == "before_startup_migrations" for row in rows)
        calls = [row for row in rows if row["message"] == "mcp_tool_call"]
        assert [(row["user_id"], row["tool"], row["result"]) for row in calls] == [(1, TOOL, "ok")]
        assert not any(value in text for value in (token, term))
        assert tuple(root.handlers) == app_handlers and root.level == logging.INFO
    finally:
        await engine.dispose()
        for handler in app_handlers:
            handler.close()


async def test_should_negotiate_and_call_with_official_client(enabled_app: FastAPI, seeded: SeededUsers) -> None:
    headers = {"Authorization": f"Bearer {await issue_for_user(settings, seeded.admin_id)}"}
    async with (
        enabled_app.router.lifespan_context(enabled_app),
        httpx2.AsyncClient(transport=httpx2.ASGITransport(app=enabled_app), headers=headers) as http,
        Client(streamable_http_client(URL, http_client=http)) as client,
    ):
        assert client.protocol_version == VERSION
        assert [tool.name for tool in (await client.list_tools()).tools] == [TOOL]
        result = await client.call_tool(TOOL, {"limit": 1})
        assert result.structured_content["total"] == 2 and len(result.structured_content["items"]) == 1
