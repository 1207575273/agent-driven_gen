import asyncio
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from starlette.types import Message, Receive, Scope, Send

from app.main import SpaStaticFiles, create_app
from app.platform.config import ConfigError, settings


async def test_should_reserve_both_paths_when_disabled_with_spa(tmp_path: Path) -> None:
    app = create_app()
    (tmp_path / "index.html").write_text("spa-shell", encoding="utf-8")
    app.mount("/", SpaStaticFiles(directory=tmp_path, html=True))
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://localhost") as client:
        assert (await client.get("/roles")).status_code == 200
        for path in ("/mcp", "/mcp/"):
            for method in ("GET", "POST", "DELETE", "OPTIONS"):
                assert (await client.request(method, path)).status_code == 404


async def test_should_keep_request_ids_isolated_when_reserved_responses_overlap() -> None:
    app = create_app()
    first_started, second_sent = asyncio.Event(), asyncio.Event()

    async def delayed_app(scope: Scope, receive: Receive, send: Send) -> None:
        async def delayed_send(message: Message) -> None:
            if message["type"] == "http.response.start" and scope["path"] == "/mcp":
                first_started.set()
                await second_sent.wait()
            await send(message)

        await app(scope, receive, delayed_send)

    async with AsyncClient(transport=ASGITransport(app=delayed_app), base_url="http://localhost") as client:
        async with asyncio.timeout(5):
            first = asyncio.create_task(client.get("/mcp", headers={"X-Request-ID": "first"}))
            await first_started.wait()
            try:
                second = await client.get("/mcp/", headers={"X-Request-ID": "second"})
            finally:
                second_sent.set()
            assert (await first).headers["X-Request-ID"] == "first"
            assert second.headers["X-Request-ID"] == "second"


def test_should_require_iam_when_mcp_enabled(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings.modules, "enabled", ["mcp"])
    with pytest.raises(ConfigError, match="iam"):
        create_app()


def test_should_require_configuration_when_enabled(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings.modules, "enabled", ["iam", "mcp"])
    with pytest.raises(ConfigError, match="audience"):
        create_app()
