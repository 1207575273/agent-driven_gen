import { describeError } from "@/lib/api";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  type RoleCreate,
  type RoleUpdate,
  type RolesListQuery,
  type UserCreate,
  type UserUpdate,
  type UsersListQuery,
  permissionsApi,
  rolesApi,
  usersApi,
} from "./api";

export const USERS_KEY = ["users"] as const;
export const ROLES_KEY = ["roles"] as const;
export const PERMISSIONS_KEY = ["permissions"] as const;

// 后端单页上限; 拉"选项"类数据(如角色筛选项)时用它, 不用于列表本身
export const OPTIONS_LIMIT = 100;

// 服务端分页 / 过滤 / 排序: 查询对象就是 queryKey 的一部分, 参数一变就重新请求;
// keepPreviousData 让翻页 / 改筛选时旧数据留在屏上, 不闪骨架。
export function useUsersQuery(query: UsersListQuery, enabled = true) {
  return useQuery({
    queryKey: [...USERS_KEY, "list", query],
    queryFn: () => usersApi.list(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useRolesQuery(query: RolesListQuery, enabled = true) {
  return useQuery({
    queryKey: [...ROLES_KEY, "list", query],
    queryFn: () => rolesApi.list(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

// 角色作为下拉 / 筛选选项: 一次拉满(角色数量远小于单页上限), 缓存久一点。
export function useRoleOptionsQuery(enabled = true) {
  return useQuery({
    queryKey: [...ROLES_KEY, "options"],
    queryFn: () => rolesApi.list({ limit: OPTIONS_LIMIT, offset: 0, sort: "code", order: "asc" }),
    staleTime: 60_000,
    enabled,
  });
}

// 权限目录来自代码声明, 基本不变, 缓存久一点。
export function usePermissionsQuery(enabled = true) {
  return useQuery({
    queryKey: PERMISSIONS_KEY,
    queryFn: permissionsApi.list,
    staleTime: 5 * 60_000,
    enabled,
  });
}

function useInvalidate(keys: readonly (readonly string[])[]) {
  const queryClient = useQueryClient();
  return () => {
    for (const key of keys) {
      void queryClient.invalidateQueries({ queryKey: key });
    }
  };
}

const onError = (error: unknown) => {
  toast.error(describeError(error));
};

// 写操作: 成功后失效相关缓存(前缀匹配, 所有分页 / 筛选组合一起刷新)并提示; 失败统一 toast 后端给的 detail。
export function useUserMutations() {
  const invalidate = useInvalidate([USERS_KEY]);
  const done = (message: string) => () => {
    invalidate();
    toast.success(message);
  };
  return {
    create: useMutation({
      mutationFn: (body: UserCreate) => usersApi.create(body),
      onSuccess: done("用户已创建"),
      onError,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: number; body: UserUpdate }) => usersApi.update(id, body),
      onSuccess: done("用户已更新"),
      onError,
    }),
    setRoles: useMutation({
      mutationFn: ({ id, roleCodes }: { id: number; roleCodes: string[] }) =>
        usersApi.setRoles(id, roleCodes),
      onSuccess: done("角色已分配"),
      onError,
    }),
    remove: useMutation({
      mutationFn: (id: number) => usersApi.remove(id),
      onSuccess: done("用户已删除"),
      onError,
    }),
    // 批量: 逐个调接口(后端没有批量端点), 全部完成后统一失效缓存
    bulkUpdate: useMutation({
      mutationFn: async ({ ids, body }: { ids: number[]; body: UserUpdate }) => {
        for (const id of ids) {
          await usersApi.update(id, body);
        }
      },
      onSuccess: done("已批量更新"),
      onError,
    }),
    bulkRemove: useMutation({
      mutationFn: async (ids: number[]) => {
        for (const id of ids) {
          await usersApi.remove(id);
        }
      },
      onSuccess: done("已批量删除"),
      onError,
    }),
  };
}

export function useRoleMutations() {
  const invalidate = useInvalidate([ROLES_KEY, USERS_KEY]);
  const done = (message: string) => () => {
    invalidate();
    toast.success(message);
  };
  return {
    create: useMutation({
      mutationFn: (body: RoleCreate) => rolesApi.create(body),
      onSuccess: done("角色已创建"),
      onError,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: number; body: RoleUpdate }) => rolesApi.update(id, body),
      onSuccess: done("角色已更新"),
      onError,
    }),
    setPermissions: useMutation({
      mutationFn: ({ id, permissionCodes }: { id: number; permissionCodes: string[] }) =>
        rolesApi.setPermissions(id, permissionCodes),
      onSuccess: done("权限已更新"),
      onError,
    }),
    remove: useMutation({
      mutationFn: (id: number) => rolesApi.remove(id),
      onSuccess: done("角色已删除"),
      onError,
    }),
  };
}
