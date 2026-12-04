import { UsersPage } from "@/features/iam/pages/UsersPage";
import { authToken } from "@/lib/auth-token";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type RecordedCall, mockFetch } from "./mock-fetch";
import { ROLES, jsonResponse, makeMe, makeUser, renderWithProviders } from "./utils";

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

  it("should_separate_query_controls_from_the_results_when_the_directory_is_loaded", async () => {
    stubUsersApi(["*"]);
    renderWithProviders(<UsersPage />, "/users");

    const query = await screen.findByRole("region", { name: "列表查询" });
    const results = screen.getByRole("region", { name: "用户列表" });
    expect(within(query).getByRole("textbox", { name: "搜索用户名 / 显示名..." })).toBeVisible();
    expect(await within(results).findByRole("table", { name: "用户列表" })).toBeVisible();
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

  it("should_clear_selection_when_the_page_changes", async () => {
    const many = Array.from({ length: 12 }, (_, index) => makeUser(index + 1, `user${index + 1}`));
    stubUsersApi(["*"], many);
    renderWithProviders(<UsersPage />, "/users");

    await userEvent.click(await screen.findByRole("checkbox", { name: "选择 user1" }));
    await userEvent.click(screen.getByRole("button", { name: "下一页" }));
    expect(await screen.findByRole("checkbox", { name: "选择 user11" })).not.toBeChecked();
    expect(screen.queryByRole("toolbar", { name: /批量操作/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "上一页" }));
    expect(await screen.findByRole("checkbox", { name: "选择 user1" })).not.toBeChecked();
  });

  it("should_offer_retry_instead_of_empty_results_when_the_list_fails", async () => {
    let attempts = 0;
    mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["*"]),
      "GET /api/v1/roles": ({ query }) => pageOf(ROLES, query),
      "GET /api/v1/users": ({ query }) =>
        attempts++ === 0 ? jsonResponse({ detail: "服务暂不可用" }, 503) : pageOf(USERS, query),
    });
    renderWithProviders(<UsersPage />, "/users");

    expect(await screen.findByRole("alert")).toHaveTextContent("用户列表加载失败");
    expect(screen.queryByText("没有用户")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(await screen.findByText("alice")).toBeVisible();
  });

  it("should_keep_bulk_actions_disabled_when_returning_during_a_pending_bulk_update", async () => {
    const users = Array.from({ length: 11 }, (_, index) =>
      makeUser(index + 1, `account-${index + 1}`),
    );
    let finishUpdate: () => void = () => {
      throw new Error("批量操作测试尚未初始化");
    };
    const pendingUpdate = new Promise<void>((resolve) => {
      finishUpdate = resolve;
    });
    const fetchMock = mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["*"]),
      "GET /api/v1/users": ({ query }) => pageOf(users, query),
      "GET /api/v1/roles": ({ query }) => pageOf(ROLES, query),
      "POST /api/v1/users/1/update": async () => {
        await pendingUpdate;
        return makeUser(1, "account-1");
      },
    });
    renderWithProviders(<UsersPage />, "/users");

    await userEvent.click(await screen.findByRole("checkbox", { name: "选择 account-1" }));
    const toolbar = () => screen.getByRole("toolbar", { name: /批量操作/ });
    try {
      await userEvent.click(within(toolbar()).getByRole("button", { name: "停用" }));
      await waitFor(() => expect(fetchMock.find("POST", "/api/v1/users/1/update")).toBeDefined());
      await userEvent.click(screen.getByRole("button", { name: "下一页" }));
      await screen.findByRole("checkbox", { name: "选择 account-11" });
      await userEvent.click(screen.getByRole("button", { name: "上一页" }));
      await userEvent.click(await screen.findByRole("checkbox", { name: "选择 account-1" }));

      expect(within(toolbar()).getByRole("button", { name: "启用" })).toBeDisabled();
    } finally {
      finishUpdate();
    }
    await waitFor(() =>
      expect(within(toolbar()).getByRole("button", { name: "启用" })).toBeEnabled(),
    );
  });

  it("should_clear_all_filter_keys_when_resetting_without_role_catalog_access", async () => {
    const fetchMock = mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["user:read"]),
      "GET /api/v1/users": ({ query }) => pageOf(USERS, query),
      "GET /api/v1/roles": () => jsonResponse({ detail: "没有权限" }, 403),
    });
    renderWithProviders(
      <UsersPage />,
      "/users?q=alice&role=platform_admin&is_active=true&size=20&sort=username&order=asc",
    );
    await screen.findByText("alice");

    await userEvent.click(screen.getByRole("button", { name: "重置" }));

    await waitFor(() =>
      expect(queryOf(fetchMock.last("GET", "/api/v1/users"))).toEqual({
        limit: "20",
        offset: "0",
        sort: "username",
        order: "asc",
      }),
    );
  });

  it("should_allow_changing_page_size_when_the_url_limit_is_rejected", async () => {
    mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["user:read"]),
      "GET /api/v1/users": ({ query }) =>
        query.get("limit") === "101"
          ? jsonResponse({ detail: "超出分页上限" }, 422)
          : pageOf(USERS, query),
      "GET /api/v1/roles": () => jsonResponse({ detail: "没有权限" }, 403),
    });
    renderWithProviders(<UsersPage />, "/users?size=101");
    expect(await screen.findByRole("alert")).toHaveTextContent("用户列表加载失败");

    const pageSize = screen.getByRole("combobox", { name: "每页条数" });
    expect(pageSize).toHaveTextContent("101");
    pageSize.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(await screen.findByRole("option", { name: "20" }));

    expect(await screen.findByText("alice")).toBeVisible();
  });

  it("should_recover_results_when_clearing_filters_from_the_empty_state", async () => {
    const fetchMock = mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["user:read"]),
      "GET /api/v1/users": ({ query }) => pageOf(query.has("q") ? [] : USERS, query),
    });
    renderWithProviders(<UsersPage />, "/users?q=missing&size=20&sort=username&order=asc");

    expect(await screen.findByText("没有匹配的结果")).toBeVisible();
    expect(screen.getByText("共 0 条", { exact: true })).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "列表分页" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "清除筛选条件" }));

    expect(await screen.findByText("alice")).toBeVisible();
    expect(queryOf(fetchMock.last("GET", "/api/v1/users"))).toEqual({
      limit: "20",
      offset: "0",
      sort: "username",
      order: "asc",
    });
  });

  it("should_enable_role_assignment_after_retrying_the_failed_catalog", async () => {
    let first = true;
    mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["*"]),
      "GET /api/v1/users": ({ query }) => pageOf(USERS, query),
      "GET /api/v1/roles": ({ query }) => {
        if (first) {
          first = false;
          return jsonResponse({ detail: "目录不可用" }, 503);
        }
        return pageOf(ROLES, query);
      },
    });
    renderWithProviders(<UsersPage />, "/users");

    await userEvent.click(await screen.findByRole("button", { name: "alice 的操作" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "分配角色" }));
    const dialog = within(await screen.findByRole("dialog", { name: "分配角色" }));
    expect(dialog.getByRole("button", { name: "保存" })).toBeDisabled();
    expect(await dialog.findByRole("alert")).toHaveTextContent("角色目录加载失败");

    await userEvent.click(dialog.getByRole("button", { name: "重试" }));
    expect(await dialog.findByRole("checkbox", { name: /普通成员/ })).toBeChecked();
    expect(dialog.getByRole("button", { name: "保存" })).toBeEnabled();
  });

  it("should_avoid_the_role_catalog_request_when_read_permission_is_missing", async () => {
    const fetchMock = mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["user:read", "user:write"]),
      "GET /api/v1/users": ({ query }) => pageOf(USERS, query),
      "GET /api/v1/roles": () => jsonResponse({ detail: "没有权限" }, 403),
    });
    renderWithProviders(<UsersPage />, "/users");

    await userEvent.click(await screen.findByRole("button", { name: "alice 的操作" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "分配角色" }));
    const dialog = within(await screen.findByRole("dialog", { name: "分配角色" }));
    expect(dialog.getByText("当前账号没有查看角色目录的权限。")).toBeVisible();
    expect(dialog.getByRole("button", { name: "保存" })).toBeDisabled();
    expect(fetchMock.find("GET", "/api/v1/roles")).toBeUndefined();
  });

  it("should_reconcile_the_list_when_a_batch_stops_after_an_update", async () => {
    let users = USERS;
    let finishReconciliation: () => void = () => {
      throw new Error("对账测试尚未初始化");
    };
    const pendingReconciliation = new Promise<void>((resolve) => {
      finishReconciliation = resolve;
    });
    const fetchMock = mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["*"]),
      "GET /api/v1/users": async ({ query }) => {
        if (users !== USERS) {
          await pendingReconciliation;
        }
        return pageOf(users, query);
      },
      "GET /api/v1/roles": ({ query }) => pageOf(ROLES, query),
      "POST /api/v1/users/1/update": () => {
        const disabled = { ...makeUser(1, "admin"), is_active: false };
        users = [disabled, ...USERS.slice(1)];
        return disabled;
      },
      "POST /api/v1/users/2/update": () => jsonResponse({ detail: "暂时无法停用" }, 503),
    });
    renderWithProviders(<UsersPage />, "/users");

    await userEvent.click(await screen.findByRole("checkbox", { name: "全选本页" }));
    const toolbar = () => within(screen.getByRole("toolbar", { name: /批量操作/ }));
    try {
      await userEvent.click(toolbar().getByRole("button", { name: "停用" }));
      expect(await screen.findByText(/已完成 1 个.*未确认 1 个.*未执行 1 个/)).toBeVisible();
      expect(toolbar().getByRole("button", { name: "启用" })).toBeDisabled();
    } finally {
      finishReconciliation();
    }
    const changedUser = within(screen.getByRole("row", { name: /选择 admin/ }));
    expect(await changedUser.findByText("停用", { exact: true })).toBeVisible();
    await waitFor(() =>
      expect(changedUser.getByRole("checkbox", { name: "选择 admin" })).not.toBeChecked(),
    );
    expect(fetchMock.find("POST", "/api/v1/users/3/update")).toBeUndefined();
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
