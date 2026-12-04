import { DashboardPage } from "@/features/dashboard/pages/DashboardPage";
import { authToken } from "@/lib/auth-token";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockFetch } from "./mock-fetch";
import { PERMISSIONS, ROLES, jsonResponse, makeMe, makeUser, renderWithProviders } from "./utils";

describe("DashboardPage", () => {
  beforeEach(() => authToken.set("jwt"));
  afterEach(() => {
    vi.unstubAllGlobals();
    authToken.clear();
  });

  it("should_hide_management_figures_when_read_permissions_are_missing", async () => {
    const requests = mockFetch({ "GET /api/v1/auth/me": () => makeMe([]) });
    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText("当前账号暂无管理权限")).toBeVisible();
    expect(screen.queryByText("用户总数")).not.toBeInTheDocument();
    expect(requests.find("GET", "/api/v1/users")).toBeUndefined();
    expect(requests.find("GET", "/api/v1/roles")).toBeUndefined();
  });

  it("should_group_available_metrics_by_management_task_when_both_permissions_are_present", async () => {
    mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["user:read", "role:read"]),
      "GET /api/v1/users": () => ({ items: [makeUser(1, "alice")], total: 1, limit: 5, offset: 0 }),
      "GET /api/v1/roles": () => ({ items: ROLES, total: 2, limit: 5, offset: 0 }),
      "GET /api/v1/permissions": () => PERMISSIONS,
    });
    renderWithProviders(<DashboardPage />);

    const accounts = await screen.findByRole("region", { name: "账号概况" });
    const access = screen.getByRole("region", { name: "访问控制" });
    expect(within(accounts).getByRole("link", { name: "用户总数" })).toHaveAttribute(
      "href",
      "/users",
    );
    expect(within(access).getByRole("link", { name: "角色" })).toHaveAttribute("href", "/roles");
  });

  it("should_recover_recent_users_when_the_request_initially_fails", async () => {
    let failed = false;
    mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["user:read"]),
      "GET /api/v1/users": ({ query }) => {
        if (query.get("sort") === "created_at" && !failed) {
          failed = true;
          return jsonResponse({ detail: "服务暂不可用" }, 503);
        }
        return { items: [makeUser(1, "alice")], total: 1, limit: 5, offset: 0 };
      },
    });
    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText("最近创建的用户加载失败")).toBeVisible();
    expect(screen.queryByText("还没有用户")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(await screen.findByText("@alice")).toBeVisible();
  });

  it("should_link_to_the_active_user_filter_when_the_enabled_count_is_loaded", async () => {
    mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["user:read"]),
      "GET /api/v1/users": () => ({ items: [makeUser(1, "alice")], total: 1, limit: 5, offset: 0 }),
    });
    renderWithProviders(<DashboardPage />);

    expect(await screen.findByRole("link", { name: "启用用户" })).toHaveAttribute(
      "href",
      "/users?is_active=true",
    );
  });

  it("should_offer_a_local_retry_when_the_permission_count_cannot_load", async () => {
    let first = true;
    mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["role:read"]),
      "GET /api/v1/roles": () => ({ items: ROLES, total: 2, limit: 5, offset: 0 }),
      "GET /api/v1/permissions": () => {
        if (first) {
          first = false;
          return jsonResponse({ detail: "目录不可用" }, 503);
        }
        return PERMISSIONS;
      },
    });
    renderWithProviders(<DashboardPage />);

    const role = await screen.findByRole("row", { name: /平台管理员/ });
    expect(within(role).getByRole("cell", { name: "未获取" })).toBeVisible();
    await userEvent.click(await screen.findByRole("button", { name: "重试加载权限码" }));
    expect(await within(role).findByRole("cell", { name: "4" })).toBeVisible();
  });

  it("should_count_only_concrete_permissions_when_a_role_has_the_wildcard", async () => {
    mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["role:read"]),
      "GET /api/v1/roles": () => ({ items: ROLES, total: 2, limit: 5, offset: 0 }),
      "GET /api/v1/permissions": () => PERMISSIONS,
    });
    renderWithProviders(<DashboardPage />);

    const role = await screen.findByRole("row", { name: /平台管理员/ });
    expect(await within(role).findByRole("cell", { name: "4" })).toBeVisible();
  });
});
