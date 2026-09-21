import { authToken, useAuthToken } from "@/lib/auth-token";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ChangePasswordRequest, type LoginRequest, authApi } from "../api";
import { hasPermission } from "./permissions";

export const ME_KEY = ["me"] as const;

// 当前登录人: 只有持有令牌才查; 401 时中间件会清令牌, 这里随之停用并回到未登录态。
export function useMe() {
  const token = useAuthToken();
  return useQuery({
    queryKey: ME_KEY,
    queryFn: authApi.me,
    enabled: token !== null,
    retry: false,
    staleTime: 60_000,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginRequest) => authApi.login(body),
    onSuccess: (token) => {
      authToken.set(token.access_token);
      void queryClient.invalidateQueries({ queryKey: ME_KEY });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return () => {
    authToken.clear();
    queryClient.removeQueries({ queryKey: ME_KEY });
  };
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: ChangePasswordRequest) => authApi.changePassword(body),
  });
}

// 组件里按权限码显隐按钮 / 菜单; 未加载到 /me 时一律视为无权限, 避免闪一下再消失。
export function usePermission(code: string): boolean {
  const { data } = useMe();
  return hasPermission(data?.permission_codes, code);
}
