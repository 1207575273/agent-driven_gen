"""orders 接口集成测试: 真实路由 + 真实仓储 + 内存 SQLite, 只走 GET / POST。"""

from httpx import AsyncClient

BASE = "/api/v1/orders"


def _payload(name: str = "alice") -> dict[str, object]:
    return {
        "customer_name": name,
        "lines": [
            {"sku": "sku-1", "quantity": 2, "unit_price_cents": 150},
            {"sku": "sku-2", "quantity": 1, "unit_price_cents": 300},
        ],
    }


async def test_should_create_order_with_lines(client: AsyncClient) -> None:
    resp = await client.post(BASE, json=_payload())

    assert resp.status_code == 201
    body = resp.json()
    assert body["id"] >= 1
    assert body["status"] == "draft"
    assert body["total_cents"] == 600
    assert [line["subtotal_cents"] for line in body["lines"]] == [300, 300]


async def test_should_list_orders_as_page(client: AsyncClient) -> None:
    await client.post(BASE, json=_payload("a"))
    await client.post(BASE, json=_payload("b"))

    resp = await client.get(f"{BASE}?limit=1&offset=1")

    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] == 2
    assert len(body["items"]) == 1
    assert body["items"][0]["customer_name"] == "b"


async def test_should_reject_out_of_range_pagination(client: AsyncClient) -> None:
    assert (await client.get(f"{BASE}?limit=0")).status_code == 422
    assert (await client.get(f"{BASE}?limit=101")).status_code == 422
    assert (await client.get(f"{BASE}?offset=-1")).status_code == 422


async def test_should_reject_invalid_payload(client: AsyncClient) -> None:
    resp = await client.post(BASE, json={"customer_name": "", "lines": []})

    assert resp.status_code == 422


async def test_should_update_customer_name_via_post(client: AsyncClient) -> None:
    created = (await client.post(BASE, json=_payload())).json()

    resp = await client.post(f"{BASE}/{created['id']}/update", json={"customer_name": "carol"})

    assert resp.status_code == 200
    assert resp.json()["customer_name"] == "carol"


async def test_should_confirm_draft_order(client: AsyncClient) -> None:
    created = (await client.post(BASE, json=_payload())).json()

    resp = await client.post(f"{BASE}/{created['id']}/confirm")

    assert resp.status_code == 200
    assert resp.json()["status"] == "confirmed"
    assert resp.json()["total_cents"] == 600


async def test_should_map_domain_rule_violation_to_400(client: AsyncClient) -> None:
    created = (await client.post(BASE, json={"customer_name": "empty", "lines": []})).json()

    resp = await client.post(f"{BASE}/{created['id']}/confirm")

    assert resp.status_code == 400
    assert resp.json()["code"] == "order_empty"


async def test_should_cancel_then_reject_second_cancel(client: AsyncClient) -> None:
    created = (await client.post(BASE, json=_payload())).json()

    first = await client.post(f"{BASE}/{created['id']}/cancel")
    second = await client.post(f"{BASE}/{created['id']}/cancel")

    assert first.status_code == 200
    assert first.json()["status"] == "cancelled"
    assert second.status_code == 400
    assert second.json()["code"] == "order_invalid_state"


async def test_should_delete_via_post_then_report_missing(client: AsyncClient) -> None:
    created = (await client.post(BASE, json=_payload())).json()

    delete_resp = await client.post(f"{BASE}/{created['id']}/delete")
    get_resp = await client.get(f"{BASE}/{created['id']}")

    assert delete_resp.status_code == 200
    assert delete_resp.json() == {"success": True}
    assert get_resp.status_code == 404
