import { AuthenticatedLayout } from "@/components/layout/authenticated-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { NotFoundError } from "@/features/errors";
import { RequireAuth } from "@/features/iam/auth/RequireAuth";
import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";

// 页面按路由懒加载: 每个页面一个 chunk。新增 feature 时加一行 lazy + 一条 Route(放在受保护布局里)。
const LoginPage = lazy(() =>
  import("@/features/iam/pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const DashboardPage = lazy(() =>
  import("@/features/dashboard/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
const UsersPage = lazy(() =>
  import("@/features/iam/pages/UsersPage").then((m) => ({ default: m.UsersPage })),
);
const RolesPage = lazy(() =>
  import("@/features/iam/pages/RolesPage").then((m) => ({ default: m.RolesPage })),
);
const SettingsPage = lazy(() =>
  import("@/features/iam/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);

function PageFallback() {
  return (
    <div className="space-y-4 p-6" aria-busy="true" aria-label="页面加载中">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

// /login 公开; 其余全部在 RequireAuth + 应用壳之内。深链刷新的兜底在后端 SpaStaticFiles。
export function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <AuthenticatedLayout />
            </RequireAuth>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="roles" element={<RolesPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundError />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
