import { describeError } from "@/lib/api";
import {
  keepPreviousData,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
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
const USER_BULK_MUTATION_KEY = ["users", "bulk"] as const;
const BULK_RESULT_DURATION_MS = 8_000;

// 批量请求可能跨越分页或页面卸载，由查询客户端记录其进行状态。
export function useIsUserBulkPending(): boolean {
  return useIsMutating({ mutationKey: USER_BULK_MUTATION_KEY }) > 0;
}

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

class UserBatchError extends Error {
  constructor(completed: number, total: number, cause: unknown) {
    super(
      `批量操作已停止。已完成 ${completed} 个，未确认 1 个，未执行 ${total - completed - 1} 个。`,
      {
        cause,
      },
    );
    this.name = "UserBatchError";
  }
}

async function applyUserBatch(ids: number[], apply: (id: number) => Promise<unknown>) {
  let completed = 0;
  for (const id of ids) {
    try {
      await apply(id);
    } catch (error) {
      // 后端逐条提交，前面的成功不会回滚，当前请求也可能已经写入。
      throw new UserBatchError(completed, ids.length, error);
    }
    completed += 1;
  }
}

// 写入结束后失效相关缓存，列表在当前分页和筛选条件下重新对账。
export function useUserMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: USERS_KEY });
  const done = (message: string) => () => {
    void invalidate();
    toast.success(message);
  };
  const onBatchError = (error: unknown) => {
    if (!(error instanceof UserBatchError)) {
      onError(error);
      return;
    }
    toast.error(error.message, {
      description: `${describeError(error.cause)}。请核对列表后再选择要处理的用户。`,
      duration: BULK_RESULT_DURATION_MS,
    });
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
    bulkUpdate: useMutation({
      mutationKey: USER_BULK_MUTATION_KEY,
      mutationFn: ({ ids, isActive }: { ids: number[]; isActive: boolean }) =>
        applyUserBatch(ids, (id) => usersApi.update(id, { is_active: isActive })),
      onSuccess: (_, { ids, isActive }) =>
        toast.success(`已${isActive ? "启用" : "停用"} ${ids.length} 个用户`),
      onError: onBatchError,
      // 等待当前列表回读，避免管理员根据写入前的状态重新勾选并操作。
      onSettled: invalidate,
    }),
    bulkRemove: useMutation({
      mutationKey: USER_BULK_MUTATION_KEY,
      mutationFn: (ids: number[]) => applyUserBatch(ids, usersApi.remove),
      onSuccess: (_, ids) => toast.success(`已删除 ${ids.length} 个用户`),
      onError: onBatchError,
      onSettled: invalidate,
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
