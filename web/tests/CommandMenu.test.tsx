import { SearchProvider, useSearch } from "@/context/search-provider";
import { authToken } from "@/lib/auth-token";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockFetch } from "./mock-fetch";
import { ProbeRoutes, makeMe, renderWithProviders } from "./utils";

function Host() {
  const { open } = useSearch();
  return <p>面板状态: {open ? "开" : "关"}</p>;
}

function renderMenu(permissionCodes: string[]) {
  mockFetch({ "GET /api/v1/auth/me": () => makeMe(permissionCodes) });
  return renderWithProviders(
    <SearchProvider>
      <ProbeRoutes element={<Host />} />
    </SearchProvider>,
    "/",
  );
}

describe("CommandMenu", () => {
  beforeEach(() => {
    authToken.set("jwt");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    authToken.clear();
  });

  it("should_open_palette_when_pressing_ctrl_k", async () => {
    renderMenu(["*"]);
    expect(screen.getByText("面板状态: 关")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "k", ctrlKey: true });

    expect(await screen.findByPlaceholderText("输入页面名或操作...")).toBeInTheDocument();
    expect(screen.getByText("面板状态: 开")).toBeInTheDocument();
  });

  it("should_navigate_and_close_when_selecting_a_page", async () => {
    renderMenu(["*"]);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    await screen.findByPlaceholderText("输入页面名或操作...");

    await userEvent.click(await screen.findByText("角色与权限"));

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/roles"));
    expect(screen.getByText("面板状态: 关")).toBeInTheDocument();
  });

  it("should_hide_pages_without_permission", async () => {
    renderMenu(["user:read"]);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    await screen.findByPlaceholderText("输入页面名或操作...");

    expect(await screen.findByText("用户")).toBeInTheDocument();
    expect(screen.queryByText("角色与权限")).not.toBeInTheDocument();
  });

  it("should_clear_token_when_selecting_logout", async () => {
    renderMenu(["*"]);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    await screen.findByPlaceholderText("输入页面名或操作...");

    await userEvent.click(await screen.findByText("退出登录"));

    await waitFor(() => expect(authToken.get()).toBeNull());
  });
});
