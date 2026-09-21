"""平台级 HTTP 行为: 健康检查、request-id 生成与透传、业务异常映射(401 / 403 / 404)。"""

from httpx import AsyncClient


async def test_should_report_health_with_profile(client: AsyncClient) -> None:
    resp = await client.get("/api/v1/health")

    assert resp.status_code == 200
    assert resp.json() == {"status": "ok", "profile": "test"}


async def test_should_generate_request_id_when_absent(client: AsyncClient) -> None:
    resp = await client.get("/api/v1/health")

    request_id = resp.headers.get("X-Request-ID")
    assert request_id
    assert len(request_id) >= 8


async def test_should_echo_request_id_when_provided(client: AsyncClient) -> None:
    resp = await client.get("/api/v1/health", headers={"X-Request-ID": "trace-abc-123"})

    assert resp.headers.get("X-Request-ID") == "trace-abc-123"


async def test_should_map_missing_token_to_401_with_challenge(client: AsyncClient) -> None:
    resp = await client.get("/api/v1/users")

    assert resp.status_code == 401
    assert resp.json()["code"] == "unauthorized"
    assert resp.headers.get("WWW-Authenticate") == "Bearer"


async def test_should_map_missing_permission_to_403(member_client: AsyncClient) -> None:
    resp = await member_client.get("/api/v1/users")

    assert resp.status_code == 403
    assert resp.json()["code"] == "forbidden"


async def test_should_map_not_found_to_404_with_code(admin_client: AsyncClient) -> None:
    resp = await admin_client.get("/api/v1/users/9999")

    assert resp.status_code == 404
    body = resp.json()
    assert body["code"] == "not_found"
    assert "User" in body["detail"]
