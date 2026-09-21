import type { paths } from "@/client/schema";
import { type Schemas, api, unwrap } from "@/lib/api";

// iam 接口封装: 路径、方法、入出参全部由 schema.d.ts 约束, 改后端契约这里会直接编译报错。
export type Me = Schemas["MePublic"];
export type User = Schemas["UserPublic"];
export type UserCreate = Schemas["UserCreate"];
export type UserUpdate = Schemas["UserUpdate"];
export type UserPage = Schemas["Page_UserPublic_"];
export type Role = Schemas["RolePublic"];
export type RoleCreate = Schemas["RoleCreate"];
export type RoleUpdate = Schemas["RoleUpdate"];
export type RolePage = Schemas["Page_RolePublic_"];
export type Permission = Schemas["PermissionPublic"];
export type LoginRequest = Schemas["LoginRequest"];
export type TokenResponse = Schemas["TokenResponse"];
export type ChangePasswordRequest = Schemas["ChangePasswordRequest"];
export type SortOrder = Schemas["SortOrder"];

// 列表查询参数直接取生成的 GET 查询类型: limit / offset / q / sort / order + 各自的过滤字段,
// 服务端分页 / 过滤 / 排序, 前端不再拉全量本地筛。
export type UsersListQuery = NonNullable<paths["/api/v1/users"]["get"]["parameters"]["query"]>;
export type RolesListQuery = NonNullable<paths["/api/v1/roles"]["get"]["parameters"]["query"]>;
export type UsersSortKey = NonNullable<UsersListQuery["sort"]>;
export type RolesSortKey = NonNullable<RolesListQuery["sort"]>;

export const USERS_SORT_KEYS: readonly UsersSortKey[] = [
  "id",
  "username",
  "display_name",
  "is_active",
  "created_at",
];
export const ROLES_SORT_KEYS: readonly RolesSortKey[] = ["id", "code", "name", "created_at"];

export const authApi = {
  login: async (body: LoginRequest): Promise<TokenResponse> =>
    unwrap(await api.POST("/api/v1/auth/login", { body })),
  me: async (): Promise<Me> => unwrap(await api.GET("/api/v1/auth/me")),
  changePassword: async (body: ChangePasswordRequest) =>
    unwrap(await api.POST("/api/v1/auth/change-password", { body })),
};

// 更新 / 分配角色 / 删除都走 POST 子路径, 与后端"只用 GET / POST"约定一致。
// 数组参数 role 由 openapi-fetch 默认序列化成 role=a&role=b, 与 FastAPI 的 list[str] 解析一致。
export const usersApi = {
  list: async (query: UsersListQuery): Promise<UserPage> =>
    unwrap(await api.GET("/api/v1/users", { params: { query } })),
  create: async (body: UserCreate): Promise<User> =>
    unwrap(await api.POST("/api/v1/users", { body })),
  update: async (id: number, body: UserUpdate): Promise<User> =>
    unwrap(
      await api.POST("/api/v1/users/{user_id}/update", {
        params: { path: { user_id: id } },
        body,
      }),
    ),
  setRoles: async (id: number, roleCodes: string[]): Promise<User> =>
    unwrap(
      await api.POST("/api/v1/users/{user_id}/roles", {
        params: { path: { user_id: id } },
        body: { role_codes: roleCodes },
      }),
    ),
  remove: async (id: number) =>
    unwrap(await api.POST("/api/v1/users/{user_id}/delete", { params: { path: { user_id: id } } })),
};

export const rolesApi = {
  list: async (query: RolesListQuery): Promise<RolePage> =>
    unwrap(await api.GET("/api/v1/roles", { params: { query } })),
  create: async (body: RoleCreate): Promise<Role> =>
    unwrap(await api.POST("/api/v1/roles", { body })),
  update: async (id: number, body: RoleUpdate): Promise<Role> =>
    unwrap(
      await api.POST("/api/v1/roles/{role_id}/update", {
        params: { path: { role_id: id } },
        body,
      }),
    ),
  setPermissions: async (id: number, permissionCodes: string[]): Promise<Role> =>
    unwrap(
      await api.POST("/api/v1/roles/{role_id}/permissions", {
        params: { path: { role_id: id } },
        body: { permission_codes: permissionCodes },
      }),
    ),
  remove: async (id: number) =>
    unwrap(await api.POST("/api/v1/roles/{role_id}/delete", { params: { path: { role_id: id } } })),
};

export const permissionsApi = {
  list: async (): Promise<Permission[]> => unwrap(await api.GET("/api/v1/permissions")),
};
