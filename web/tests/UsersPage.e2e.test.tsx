import { UsersPage } from "@/features/iam/pages/UsersPage";
import { authToken } from "@/lib/auth-token";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type RecordedCall, mockFetch } from "./mock-fetch";
import { ROLES, makeMe, makeUser, renderWithProviders } from "./utils";

const USERS = [makeUser(1, "admin"), makeUser(2, "alice"), makeUser(3, "bob")];

// 服务端分页桩: 按 limit / offset 切片并回填 total, 与后端 Page[T] 契约一致
function pageOf<T>(items: T[], query: URLSearchParams) {
  const limit = Number(query.get("limit") ?? 10);
  const offset = Number(query.get("offset") ?? 0);
  return { items: items.slice(offset, offset + limit), total: items.length, limit, offset };
}

function stubUsersApi(permissionCodes: string[], users = USERS) {
  return mockFetch({
    "GET /api/v1/auth/me": () => makeMe(permissionCodes),
    "GET /api/v1/users": ({ query }: RecordedCall) => pageOf(users, query),
    "GET /api/v1/roles": ({ query }: RecordedCall) => pageOf(ROLES, query),
    "POST /api/v1/users": ({ body }) => ({
      ...makeUser(9, (body as { username: string }).username),
      roles: [],
    }),
    "POST /api/v1/users/2/update": () => ({ ...USERS[1], is_active: false }),
  });
}

const queryOf = (call: RecordedCall | undefined) => Object.fromEntries(call?.query ?? []);

describe("UsersPage", () => {
  beforeEach(() => {
    authToken.set("jwt");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    authToken.clear();
  });

  it("should_list_users_with_bearer_header_and_default_query_when_loaded", async () => {
    const fetchMock = stubUsersApi(["*"]);
    renderWithProviders(<UsersPage />, "/users");

    expect(await screen.findByText("alice")).toBeInTheDocument();
    expect(screen.getByText("第 1-3 条, 共 3 条")).toBeInTheDocument();
    const first = fetchMock.find("GET", "/api/v1/users");
    expect(first?.headers.get("Authorization")).toBe("Bearer jwt");
    // 默认: 第一页 10 条, 按创建时间倒序, 无过滤
    expect(queryOf(first)).toEqual({ limit: "10", offset: "0", sort: "created_at", order: "desc" });
  });

  it("should_restore_query_from_url_when_opened_with_search_params", async () => {
    const fetchMock = stubUsersApi(["*"]);
    renderWithProviders(
      <UsersPage />,
      "/users?page=2&size=20&q=al&is_active=true&role=member&role=platform_admin&sort=username&order=asc",
    );

    await waitFor(() => expect(fetchMock.find("GET", "/api/v1/users")).toBeDefined());
    const query = fetchMock.find("GET", "/api/v1/users")?.query;
    expect(query?.get("limit")).toBe("20");
    expect(query?.get("offset")).toBe("20");
    expect(query?.get("q")).toBe("al");
    expect(query?.get("is_active")).toBe("true");
    expect(query?.getAll("role")).toEqual(["member", "platform_admin"]);
    expect(query?.get("sort")).toBe("username");
    expect(query?.get("order")).toBe("asc");
    // 搜索框回显 URL 里的 q
    expect(screen.getByPlaceholderText("搜索用户名 / 显示名...")).toHaveValue("al");
  });

  it("should_request_with_q_after_debounce_when_typing_in_search", async () => {
    const fetchMock = stubUsersApi(["*"]);
    renderWithProviders(<UsersPage />, "/users");
    await screen.findByText("alice");
    const before = fetchMock.filter("GET", "/api/v1/users").length;

    await userEvent.type(screen.getByPlaceholderText("搜索用户名 / 显示名..."), "bo");

    // 防抖: 输入过程中不发请求, 停下 300ms 后只多发一次且带 q, offset 归零
    expect(fetchMock.filter("GET", "/api/v1/users").length).toBe(before);
    await waitFor(() => expect(fetchMock.last("GET", "/api/v1/users")?.query.get("q")).toBe("bo"));
    expect(fetchMock.filter("GET", "/api/v1/users").length).toBe(before + 1);
    expect(fetchMock.last("GET", "/api/v1/users")?.query.get("offset")).toBe("0");
  });

  it("should_request_with_is_active_when_picking_status_facet", async () => {
    const fetchMock = stubUsersApi(["*"]);
    renderWithProviders(<UsersPage />, "/users");
    await screen.findByText("alice");

    await userEvent.click(screen.getByRole("button", { name: "按状态筛选" }));
    await userEvent.click(await screen.findByRole("option", { name: /停用/ }));

    await waitFor(() =>
      expect(fetchMock.last("GET", "/api/v1/users")?.query.get("is_active")).toBe("false"),
    );
    // 启用 + 停用 同时勾选 = 不过滤
    await userEvent.click(screen.getByRole("option", { name: /启用/ }));
    await waitFor(() =>
      expect(fetchMock.last("GET", "/api/v1/users")?.query.has("is_active")).toBe(false),
    );
  });

  it("should_request_with_repeated_role_when_picking_role_facet", async () => {
    const fetchMock = stubUsersApi(["*"]);
    renderWithProviders(<UsersPage />, "/users");
    await screen.findByText("alice");

    await userEvent.click(screen.getByRole("button", { name: "按角色筛选" }));
    const listbox = await screen.findByRole("listbox");
    await userEvent.click(within(listbox).getByRole("option", { name: /普通成员/ }));
    await userEvent.click(within(listbox).getByRole("option", { name: /平台管理员/ }));

    await waitFor(() =>
      expect(fetchMock.last("GET", "/api/v1/users")?.query.getAll("role")).toEqual([
        "member",
        "platform_admin",
      ]),
    );
  });

  it("should_request_with_sort_and_order_when_clicking_column_header", async () => {
    const fetchMock = stubUsersApi(["*"]);
    renderWithProviders(<UsersPage />, "/users");
    await screen.findByText("alice");

    await userEvent.click(screen.getByRole("button", { name: "用户名" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: /降序/ }));

    await waitFor(() =>
      expect(queryOf(fetchMock.last("GET", "/api/v1/users"))).toMatchObject({
        sort: "username",
        order: "desc",
        offset: "0",
      }),
    );
  });

  it("should_request_next_offset_when_paging_and_show_range", async () => {
    const many = Array.from({ length: 25 }, (_, index) => makeUser(index + 1, `user${index + 1}`));
    const fetchMock = stubUsersApi(["*"], many);
    renderWithProviders(<UsersPage />, "/users");

    expect(await screen.findByText("第 1-10 条, 共 25 条")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "最后一页" }));

    await waitFor(() =>
      expect(queryOf(fetchMock.last("GET", "/api/v1/users"))).toMatchObject({
        limit: "10",
        offset: "20",
      }),
    );
    expect(await screen.findByText("第 21-25 条, 共 25 条")).toBeInTheDocument();
  });

  it("should_post_create_body_when_submitting_new_user_form", async () => {
    const fetchMock = stubUsersApi(["*"]);
    renderWithProviders(<UsersPage />, "/users");
    await screen.findByText("alice");

    await userEvent.click(screen.getByRole("button", { name: "新建用户" }));
    const form = await screen.findByTestId("user-create-form");
    await userEvent.type(within(form).getByLabelText("用户名"), "carol");
    await userEvent.type(within(form).getByLabelText("显示名"), "Carol");
    await userEvent.type(within(form).getByLabelText("初始密码"), "secret123");
    await userEvent.click(within(form).getByRole("checkbox", { name: /普通成员/ }));
    await userEvent.click(screen.getByRole("button", { name: "创建" }));

    await waitFor(() => expect(fetchMock.find("POST", "/api/v1/users")).toBeDefined());
    expect(fetchMock.find("POST", "/api/v1/users")?.body).toEqual({
      username: "carol",
      display_name: "Carol",
      password: "secret123",
      role_codes: ["member"],
    });
    // 成功后列表应重新拉取
    await waitFor(() => expect(fetchMock.filter("GET", "/api/v1/users").length).toBeGreaterThan(1));
  });

  it("should_hide_write_actions_when_lacking_user_write", async () => {
    stubUsersApi(["user:read"]);
    renderWithProviders(<UsersPage />, "/users");

    expect(await screen.findByText("alice")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "新建用户" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /的操作$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "全选本页" })).not.toBeInTheDocument();
  });

  it("should_show_forbidden_page_when_lacking_user_read", async () => {
    stubUsersApi([]);
    renderWithProviders(<UsersPage />, "/users");

    expect(await screen.findByText("403")).toBeInTheDocument();
  });

  it("should_post_update_when_toggling_active_from_row_menu", async () => {
    const fetchMock = stubUsersApi(["*"]);
    renderWithProviders(<UsersPage />, "/users");
    await screen.findByText("alice");

    await userEvent.click(screen.getByRole("button", { name: "alice 的操作" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "停用" }));

    await waitFor(() =>
      expect(fetchMock.find("POST", "/api/v1/users/2/update")?.body).toEqual({ is_active: false }),
    );
  });
});
