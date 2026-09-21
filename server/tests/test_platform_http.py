"""平台级 HTTP 行为: 健康检查、request-id 生成与透传、业务异常映射。"""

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


async def test_should_map_not_found_to_404_with_code(client: AsyncClient) -> None:
    resp = await client.get("/api/v1/orders/9999")

    assert resp.status_code == 404
    body = resp.json()
    assert body["code"] == "not_found"
    assert "Order" in body["detail"]
