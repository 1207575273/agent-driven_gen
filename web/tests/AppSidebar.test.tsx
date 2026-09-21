import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { authToken } from "@/lib/auth-token";
import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockFetch } from "./mock-fetch";
import { makeMe, renderWithProviders } from "./utils";

function renderSidebar(permissionCodes: string[]) {
  mockFetch({ "GET /api/v1/auth/me": () => makeMe(permissionCodes) });
  return renderWithProviders(
    <SidebarProvider>
      <AppSidebar />
    </SidebarProvider>,
    "/",
  );
}

describe("AppSidebar", () => {
  beforeEach(() => {
    authToken.set("jwt");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    authToken.clear();
  });

  it("should_show_all_nav_links_when_user_has_wildcard", async () => {
    renderSidebar(["*"]);

    expect(await screen.findByRole("link", { name: /用户/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /角色与权限/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /工作台/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /设置/ })).toBeInTheDocument();
  });

  it("should_hide_restricted_links_and_empty_groups_when_lacking_permissions", async () => {
    renderSidebar([]);

    expect(await screen.findByRole("link", { name: /工作台/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /用户/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /角色与权限/ })).not.toBeInTheDocument();
    // 访问控制组一项都不剩时整组消失
    expect(screen.queryByText("访问控制")).not.toBeInTheDocument();
  });

  it("should_render_current_user_in_footer", async () => {
    renderSidebar(["*"]);

    // display_name 与角色名都是"平台管理员", 至少各出现一次
    expect((await screen.findAllByText("平台管理员")).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("轻量 DDD 基座")).toBeInTheDocument();
  });
});
