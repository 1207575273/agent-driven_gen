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

export interface ListParams {
  limit: number;
  offset: number;
}

export const authApi = {
  login: async (body: LoginRequest): Promise<TokenResponse> =>
    unwrap(await api.POST("/api/v1/auth/login", { body })),
  me: async (): Promise<Me> => unwrap(await api.GET("/api/v1/auth/me")),
  changePassword: async (body: ChangePasswordRequest) =>
    unwrap(await api.POST("/api/v1/auth/change-password", { body })),
};

// 更新 / 分配角色 / 删除都走 POST 子路径, 与后端"只用 GET / POST"约定一致。
export const usersApi = {
  list: async (params: ListParams): Promise<UserPage> =>
    unwrap(await api.GET("/api/v1/users", { params: { query: params } })),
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
  list: async (params: ListParams): Promise<RolePage> =>
    unwrap(await api.GET("/api/v1/roles", { params: { query: params } })),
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
