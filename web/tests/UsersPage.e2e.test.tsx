import { authToken } from "@/lib/auth-token";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Role, User } from "../src/features/iam/api";
import { UsersPage } from "../src/features/iam/pages/UsersPage";
import { jsonResponse, makeMe, renderWithProviders } from "./utils";

// 交互级端到端: 走真实 lib/api.ts(含认证中间件), 用 mock fetch 当后端, 锁死 HTTP 契约。

const ROLES: Role[] = [
  {
    id: 1,
    code: "platform_admin",
    name: "平台管理员",
    description: null,
    is_system: true,
    permission_codes: ["*"],
    created_at: "2026-09-21T00:00:00Z",
    updated_at: "2026-09-21T00:00:00Z",
  },
  {
    id: 2,
    code: "member",
    name: "普通成员",
    description: null,
    is_system: true,
    permission_codes: [],
    created_at: "2026-09-21T00:00:00Z",
    updated_at: "2026-09-21T00:00:00Z",
  },
];

function makeUser(id: number, username: string): User {
  return {
    id,
    username,
    display_name: username.toUpperCase(),
    is_active: true,
    roles: [{ id: 2, code: "member", name: "普通成员" }],
    created_at: "2026-09-21T00:00:00Z",
    updated_at: "2026-09-21T00:00:00Z",
  };
}

let store: User[] = [];
let mePermissions: string[] = ["*"];
let fetchMock: ReturnType<typeof vi.fn>;

async function fakeBackend(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace("/api/v1", "");
  if (request.headers.get("Authorization") !== "Bearer tok") {
    return jsonResponse({ detail: "missing bearer token", code: "unauthorized" }, 401);
  }
  if (path === "/auth/me") {
    return jsonResponse(makeMe(mePermissions));
  }
  if (path === "/roles" && request.method === "GET") {
    return jsonResponse({ items: ROLES, total: ROLES.length, limit: 100, offset: 0 });
  }
  if (path === "/users" && request.method === "GET") {
    const limit = Number(url.searchParams.get("limit"));
    const offset = Number(url.searchParams.get("offset"));
    return jsonResponse({
      items: store.slice(offset, offset + limit),
      total: store.length,
      limit,
      offset,
    });
  }
  if (path === "/users" && request.method === "POST") {
    const body = JSON.parse(await request.clone().text()) as { username: string };
    const created = makeUser(store.length + 1, body.username);
    store.push(created);
    return jsonResponse(created, 201);
  }
  throw new Error(`unhandled fetch: ${request.method} ${path}`);
}

function findCall(method: string, pathname: string): Request | undefined {
  return fetchMock.mock.calls
    .map(([request]) => request as Request)
    .find((request) => request.method === method && new URL(request.url).pathname === pathname);
}

beforeEach(() => {
  store = [makeUser(1, "alice"), makeUser(2, "bob")];
  mePermissions = ["*"];
  authToken.set("tok");
  fetchMock = vi.fn((request: Request) => fakeBackend(request));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  authToken.clear();
});

describe("UsersPage 端到端契约", () => {
  it("should load users via GET /users with bearer token and render rows", async () => {
    renderWithProviders(<UsersPage />, "/users");

    expect(await screen.findByText("alice")).toBeInTheDocument();
    expect(screen.getByText("bob")).toBeInTheDocument();
    const request = findCall("GET", "/api/v1/users");
    expect(request).toBeDefined();
    expect(new URL(request?.url ?? "").searchParams.get("limit")).toBe("20");
    expect(request?.headers.get("Authorization")).toBe("Bearer tok");
    expect(screen.getByText(/共 2 条/)).toBeInTheDocument();
  });

  it("should create a user via POST /users with the form body", async () => {
    renderWithProviders(<UsersPage />, "/users");
    await screen.findByText("alice");

    fireEvent.click(await screen.findByRole("button", { name: "新建用户" }));
    fireEvent.change(await screen.findByLabelText("用户名"), { target: { value: "carol" } });
    fireEvent.change(screen.getByLabelText("显示名"), { target: { value: "Carol" } });
    fireEvent.change(screen.getByLabelText("初始密码"), { target: { value: "pw123456" } });
    fireEvent.click(await screen.findByLabelText(/普通成员/));
    fireEvent.submit(screen.getByTestId("user-create-form"));

    await waitFor(() => expect(findCall("POST", "/api/v1/users")).toBeDefined());
    const request = findCall("POST", "/api/v1/users") as Request;
    const body = JSON.parse(await request.clone().text()) as unknown;
    expect(body).toEqual({
      username: "carol",
      display_name: "Carol",
      password: "pw123456",
      role_codes: ["member"],
    });
    expect(await screen.findByText("carol")).toBeInTheDocument();
  });

  it("should hide create and row actions without user:write", async () => {
    mePermissions = ["user:read"];

    renderWithProviders(<UsersPage />, "/users");

    expect(await screen.findByText("alice")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "新建用户" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "编辑" })).not.toBeInTheDocument();
  });
});
