import { RolesPage } from "@/features/iam/pages/RolesPage";
import { authToken } from "@/lib/auth-token";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type RecordedCall, mockFetch } from "./mock-fetch";
import { PERMISSIONS, ROLES, jsonResponse, makeMe, renderWithProviders } from "./utils";

function stubRolesApi(permissionCodes: string[]) {
  return mockFetch({
    "GET /api/v1/auth/me": () => makeMe(permissionCodes),
    "GET /api/v1/roles": ({ query }: RecordedCall) => ({
      items: ROLES,
      total: ROLES.length,
      limit: Number(query.get("limit") ?? 10),
      offset: Number(query.get("offset") ?? 0),
    }),
    "GET /api/v1/permissions": () => PERMISSIONS,
    "POST /api/v1/roles": ({ body }) => ({
      ...ROLES[1],
      id: 3,
      ...(body as object),
      is_system: false,
    }),
    "POST /api/v1/roles/2/permissions": ({ body }) => ({ ...ROLES[1], ...(body as object) }),
  });
}

describe("RolesPage", () => {
  beforeEach(() => {
    authToken.set("jwt");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    authToken.clear();
  });

  it("should_list_roles_with_permission_badges_when_loaded", async () => {
    const fetchMock = stubRolesApi(["*"]);
    renderWithProviders(<RolesPage />, "/roles");

    expect(await screen.findByText("platform_admin")).toBeInTheDocument();
    expect(screen.getByText("全部权限")).toBeInTheDocument();
    expect(screen.getByText("第 1-2 条, 共 2 条")).toBeInTheDocument();
    // 默认无排序 / 无过滤, 只带分页
    expect(Object.fromEntries(fetchMock.find("GET", "/api/v1/roles")?.query ?? [])).toEqual({
      limit: "10",
      offset: "0",
    });
  });

  it("should_request_with_q_sort_and_is_system_when_filtering_from_url", async () => {
    const fetchMock = stubRolesApi(["*"]);
    renderWithProviders(<RolesPage />, "/roles?q=adm&sort=code&order=desc&is_system=true&page=3");

    await waitFor(() => expect(fetchMock.find("GET", "/api/v1/roles")).toBeDefined());
    expect(Object.fromEntries(fetchMock.find("GET", "/api/v1/roles")?.query ?? [])).toEqual({
      limit: "10",
      offset: "20",
      q: "adm",
      sort: "code",
      order: "desc",
      is_system: "true",
    });
  });

  it("should_request_with_sort_when_clicking_name_header", async () => {
    const fetchMock = stubRolesApi(["*"]);
    renderWithProviders(<RolesPage />, "/roles");
    await screen.findByText("member");

    await userEvent.click(screen.getByRole("button", { name: "名称" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: /升序/ }));

    await waitFor(() =>
      expect(fetchMock.last("GET", "/api/v1/roles")?.query.get("sort")).toBe("name"),
    );
    expect(fetchMock.last("GET", "/api/v1/roles")?.query.get("order")).toBe("asc");
  });

  it("should_post_selected_codes_when_saving_permissions_sheet", async () => {
    const fetchMock = stubRolesApi(["*"]);
    renderWithProviders(<RolesPage />, "/roles");
    await screen.findByText("member");

    await userEvent.click(screen.getByRole("button", { name: "member 的操作" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "绑定权限" }));
    const sheet = await screen.findByRole("dialog");
    // 按模块全选 iam 组, 再单独去掉 role:write
    await userEvent.click(await within(sheet).findByRole("checkbox", { name: "全选 iam" }));
    await userEvent.click(within(sheet).getByText("role:write"));
    await userEvent.click(within(sheet).getByRole("button", { name: "保存" }));

    await waitFor(() =>
      expect(fetchMock.find("POST", "/api/v1/roles/2/permissions")).toBeDefined(),
    );
    const body = fetchMock.find("POST", "/api/v1/roles/2/permissions")?.body as {
      permission_codes: string[];
    };
    expect(body.permission_codes.sort()).toEqual(["role:read", "user:read", "user:write"]);
  });

  it("should_block_saving_when_the_permission_catalog_cannot_load", async () => {
    let attempts = 0;
    const requests = mockFetch({
      "GET /api/v1/auth/me": () => makeMe(["*"]),
      "GET /api/v1/roles": () => ({ items: ROLES, total: 2, limit: 10, offset: 0 }),
      "GET /api/v1/permissions": () =>
        attempts++ === 0 ? jsonResponse({ detail: "服务暂不可用" }, 503) : PERMISSIONS,
    });
    renderWithProviders(<RolesPage />, "/roles");

    await userEvent.click(await screen.findByRole("button", { name: "member 的操作" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "绑定权限" }));
    const sheet = within(await screen.findByRole("dialog"));
    expect(await sheet.findByRole("alert")).toHaveTextContent("权限目录加载失败");
    const save = sheet.getByRole("button", { name: "保存" });
    expect(save).toBeDisabled();
    await userEvent.click(save);
    expect(requests.find("POST", "/api/v1/roles/2/permissions")).toBeUndefined();

    await userEvent.click(sheet.getByRole("button", { name: "重试" }));
    expect(await sheet.findByRole("checkbox", { name: "全选 iam" })).toBeVisible();
    expect(save).toBeEnabled();
  });

  it("should_post_create_body_when_submitting_new_role_form", async () => {
    const fetchMock = stubRolesApi(["*"]);
    renderWithProviders(<RolesPage />, "/roles");
    await screen.findByText("member");

    await userEvent.click(screen.getByRole("button", { name: "新建角色" }));
    const form = await screen.findByTestId("role-form");
    await userEvent.type(within(form).getByLabelText("角色码"), "auditor");
    await userEvent.type(within(form).getByLabelText("名称"), "审计员");
    await userEvent.click(screen.getByRole("button", { name: "创建" }));

    await waitFor(() => expect(fetchMock.find("POST", "/api/v1/roles")).toBeDefined());
    expect(fetchMock.find("POST", "/api/v1/roles")?.body).toEqual({
      code: "auditor",
      name: "审计员",
      description: null,
      permission_codes: [],
    });
  });

  it("should_reject_invalid_role_code_before_submitting", async () => {
    const fetchMock = stubRolesApi(["*"]);
    renderWithProviders(<RolesPage />, "/roles");
    await screen.findByText("member");

    await userEvent.click(screen.getByRole("button", { name: "新建角色" }));
    const form = await screen.findByTestId("role-form");
    await userEvent.type(within(form).getByLabelText("角色码"), "Bad-Code");
    await userEvent.type(within(form).getByLabelText("名称"), "x");
    await userEvent.click(screen.getByRole("button", { name: "创建" }));

    expect(await screen.findByText(/小写字母开头/)).toBeInTheDocument();
    expect(fetchMock.find("POST", "/api/v1/roles")).toBeUndefined();
  });

  it("should_disable_delete_for_system_roles", async () => {
    stubRolesApi(["*"]);
    renderWithProviders(<RolesPage />, "/roles");
    await screen.findByText("member");

    await userEvent.click(screen.getByRole("button", { name: "platform_admin 的操作" }));

    const item = await screen.findByRole("menuitem", { name: "系统角色不可删除" });
    expect(item).toHaveAttribute("aria-disabled", "true");
  });
});
