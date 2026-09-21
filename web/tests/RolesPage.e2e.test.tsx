import { authToken } from "@/lib/auth-token";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Permission, Role } from "../src/features/iam/api";
import { RolesPage } from "../src/features/iam/pages/RolesPage";
import { jsonResponse, makeMe, renderWithProviders } from "./utils";

const CATALOG: Permission[] = [
  { code: "*", description: "全部权限", module: "iam" },
  { code: "user:read", description: "查看用户", module: "iam" },
  { code: "user:write", description: "写用户", module: "iam" },
  { code: "role:read", description: "查看角色", module: "iam" },
];

let roles: Role[] = [];
let fetchMock: ReturnType<typeof vi.fn>;

function makeRole(id: number, code: string, isSystem: boolean, codes: string[]): Role {
  return {
    id,
    code,
    name: `${code} 角色`,
    description: null,
    is_system: isSystem,
    permission_codes: codes,
    created_at: "2026-09-21T00:00:00Z",
    updated_at: "2026-09-21T00:00:00Z",
  };
}

async function fakeBackend(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace("/api/v1", "");
  if (path === "/auth/me") {
    return jsonResponse(makeMe(["*"]));
  }
  if (path === "/permissions") {
    return jsonResponse(CATALOG);
  }
  if (path === "/roles" && request.method === "GET") {
    return jsonResponse({ items: roles, total: roles.length, limit: 20, offset: 0 });
  }
  const bind = path.match(/^\/roles\/(\d+)\/permissions$/);
  if (bind && request.method === "POST") {
    const target = roles.find((role) => role.id === Number(bind[1]));
    if (!target) {
      return jsonResponse({ detail: "Role not found", code: "not_found" }, 404);
    }
    const body = JSON.parse(await request.clone().text()) as { permission_codes: string[] };
    target.permission_codes = body.permission_codes;
    return jsonResponse(target);
  }
  throw new Error(`unhandled fetch: ${request.method} ${path}`);
}

function findCall(method: string, pathname: string): Request | undefined {
  return fetchMock.mock.calls
    .map(([request]) => request as Request)
    .find((request) => request.method === method && new URL(request.url).pathname === pathname);
}

beforeEach(() => {
  roles = [
    makeRole(1, "platform_admin", true, ["*"]),
    makeRole(2, "auditor", false, ["role:read"]),
  ];
  authToken.set("tok");
  fetchMock = vi.fn((request: Request) => fakeBackend(request));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  authToken.clear();
});

describe("RolesPage 端到端契约", () => {
  it("should render roles and disable delete for system roles", async () => {
    renderWithProviders(<RolesPage />, "/roles");

    expect(await screen.findByText("auditor")).toBeInTheDocument();
    const deleteButtons = screen.getAllByRole("button", { name: "删除" });
    expect(deleteButtons[0]).toBeDisabled();
    expect(deleteButtons[1]).toBeEnabled();
  });

  it("should bind permissions via POST /roles/{id}/permissions with selected codes", async () => {
    renderWithProviders(<RolesPage />, "/roles");
    await screen.findByText("auditor");

    fireEvent.click(screen.getAllByRole("button", { name: "权限" })[1] as HTMLElement);
    // 目录里 user:read 未勾选, role:read 已勾选(来自角色现有权限)
    fireEvent.click(await screen.findByLabelText(/user:read/));
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(findCall("POST", "/api/v1/roles/2/permissions")).toBeDefined());
    const request = findCall("POST", "/api/v1/roles/2/permissions") as Request;
    const body = JSON.parse(await request.clone().text()) as unknown;
    expect(body).toEqual({ permission_codes: ["user:read", "role:read"] });
  });
});
