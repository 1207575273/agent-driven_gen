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
      <div className="mx-auto max-w-6xl space-y-4 px-6 py-8" aria-busy="true" aria-label="加载中">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  return <>{children}</>;
}
