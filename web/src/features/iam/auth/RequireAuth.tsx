import { Skeleton } from "@/components/ui/skeleton";
import { useAuthToken } from "@/lib/auth-token";
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useMe } from "./hooks";

// 受保护区域: 没令牌或 /me 失败(令牌过期、用户被停用)都送回 /login, 并记住来源以便登录后回跳。
export function RequireAuth({ children }: { children: ReactNode }) {
  const token = useAuthToken();
  const location = useLocation();
  const me = useMe();

  if (token === null || me.isError) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (me.isPending) {
    return (
      <div className="flex min-h-svh" aria-busy="true" aria-label="加载中">
        <div className="hidden w-64 border-r p-4 md:block">
          <Skeleton className="mb-6 h-8 w-32" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-2/3" />
          </div>
        </div>
        <div className="flex-1 p-6">
          <Skeleton className="mb-6 h-8 w-48" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
