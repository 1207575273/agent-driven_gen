import { describeError } from "@/lib/api";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  type RoleCreate,
  type RoleUpdate,
  type UserCreate,
  type UserUpdate,
  permissionsApi,
  rolesApi,
  usersApi,
} from "./api";

export const USERS_KEY = ["users"] as const;
export const ROLES_KEY = ["roles"] as const;
export const PERMISSIONS_KEY = ["permissions"] as const;

// 分页列表: queryKey 带 limit/offset, keepPreviousData 让翻页不闪空白。
export function useUsersQuery(limit: number, offset: number) {
  return useQuery({
    queryKey: [...USERS_KEY, { limit, offset }],
    queryFn: () => usersApi.list({ limit, offset }),
    placeholderData: keepPreviousData,
  });
}

export function useRolesQuery(limit: number, offset: number) {
  return useQuery({
    queryKey: [...ROLES_KEY, { limit, offset }],
    queryFn: () => rolesApi.list({ limit, offset }),
    placeholderData: keepPreviousData,
  });
}

// 角色下拉 / 多选用: 一次拉满(角色数量不会多)。
export function useAllRolesQuery(enabled = true) {
  return useQuery({
    queryKey: [...ROLES_KEY, "all"],
    queryFn: () => rolesApi.list({ limit: 100, offset: 0 }),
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

// 写操作: 成功后失效相关缓存并提示; 失败统一 toast 后端给的 detail。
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
