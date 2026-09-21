import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Order } from "../src/features/orders/api";
import { OrdersPage } from "../src/features/orders/pages/OrdersPage";
import { jsonResponse, renderWithQuery } from "./utils";

// 交互级端到端: 走真实 lib/api.ts(openapi-fetch), 用 mock fetch 当后端, 锁死前后端 HTTP 契约
// (列表分页 URL、新建的路径与 body、状态流转的子路径)。字段漂移由 gen:api 在编译期兜底。

let store: Order[] = [];
let fetchMock: ReturnType<typeof vi.fn>;

function makeOrder(id: number, customerName: string, status: Order["status"] = "draft"): Order {
  return {
    id,
    customer_name: customerName,
    status,
    total_cents: 300,
    lines: [{ id: id * 10, sku: "sku-1", quantity: 2, unit_price_cents: 150, subtotal_cents: 300 }],
    created_at: "2026-09-21T00:00:00Z",
    updated_at: "2026-09-21T00:00:00Z",
  };
}

async function fakeBackend(request: Request): Promise<Response> {
  const url = new URL(request.url, "http://localhost");
  const path = url.pathname.replace("/api/v1", "");
  const method = request.method;

  if (path === "/orders" && method === "GET") {
    const limit = Number(url.searchParams.get("limit"));
    const offset = Number(url.searchParams.get("offset"));
    return jsonResponse({
      items: store.slice(offset, offset + limit),
      total: store.length,
      limit,
      offset,
    });
  }
  if (path === "/orders" && method === "POST") {
    // clone 后再读 body, 让测试断言时还能再次读取原 Request
    const body = JSON.parse(await request.clone().text()) as { customer_name: string };
    const created = makeOrder(store.length + 1, body.customer_name);
    store.push(created);
    return jsonResponse(created, 201);
  }
  const action = path.match(/^\/orders\/(\d+)\/(confirm|cancel)$/);
  if (action && method === "POST") {
    const target = store.find((order) => order.id === Number(action[1]));
    if (!target) {
      return jsonResponse({ detail: "Order not found", code: "not_found" }, 404);
    }
    target.status = action[2] === "confirm" ? "confirmed" : "cancelled";
    return jsonResponse(target);
  }
  throw new Error(`unhandled fetch: ${method} ${path}`);
}

function findCall(method: string, pathname: string): Request | undefined {
  return fetchMock.mock.calls
    .map(([request]) => request as Request)
    .find((request) => request.method === method && new URL(request.url).pathname === pathname);
}

beforeEach(() => {
  store = [makeOrder(1, "种子客户")];
  fetchMock = vi.fn((request: Request) => fakeBackend(request));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OrdersPage 端到端契约", () => {
  it("should load list via GET /orders with limit and offset and render rows", async () => {
    renderWithQuery(<OrdersPage />);

    expect(await screen.findByText("种子客户")).toBeInTheDocument();
    expect(screen.getByText("草稿")).toBeInTheDocument();
    const listCall = findCall("GET", "/api/v1/orders");
    expect(listCall).toBeDefined();
    expect(new URL(listCall?.url ?? "").search).toBe("?limit=10&offset=0");
  });

  it("should create an order via POST /orders then show it in the list", async () => {
    renderWithQuery(<OrdersPage />);
    await screen.findByText("种子客户");

    fireEvent.click(screen.getByRole("button", { name: "新建订单" }));
    fireEvent.change(await screen.findByLabelText("客户名"), { target: { value: "新客户" } });
    fireEvent.change(screen.getByLabelText("SKU"), { target: { value: "sku-9" } });
    fireEvent.change(screen.getByLabelText("数量"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("单价(分)"), { target: { value: "100" } });
    fireEvent.submit(screen.getByTestId("order-form"));

    expect(await screen.findByText("新客户")).toBeInTheDocument();
    const createCall = findCall("POST", "/api/v1/orders");
    expect(createCall).toBeDefined();
    expect(JSON.parse(await (createCall as Request).clone().text())).toEqual({
      customer_name: "新客户",
      lines: [{ sku: "sku-9", quantity: 3, unit_price_cents: 100 }],
    });
  });

  it("should confirm via POST /orders/{id}/confirm and reflect new status", async () => {
    renderWithQuery(<OrdersPage />);
    await screen.findByText("种子客户");

    fireEvent.click(screen.getByRole("button", { name: "确认" }));

    // 状态流转后列表会失效重取, DOM 节点会被替换, 用 waitFor 在稳定后再断言
    await waitFor(() => expect(screen.getByText("已确认")).toBeInTheDocument());
    expect(findCall("POST", "/api/v1/orders/1/confirm")).toBeDefined();
  });
});
