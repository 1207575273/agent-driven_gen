import { RootLayout } from "@/app/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { RequireAuth } from "@/features/iam/auth/RequireAuth";
import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";

// feature 页面按路由懒加载: 每个页面一个 chunk。
// 新增 feature 时照 UsersPage 的写法加一行 lazy + 一条 Route(放在 RequireAuth 里)。
const HomePage = lazy(() => import("@/pages/HomePage").then((m) => ({ default: m.HomePage })));
const LoginPage = lazy(() =>
  import("@/features/iam/pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const UsersPage = lazy(() =>
  import("@/features/iam/pages/UsersPage").then((m) => ({ default: m.UsersPage })),
);
const RolesPage = lazy(() =>
  import("@/features/iam/pages/RolesPage").then((m) => ({ default: m.RolesPage })),
);
const NotFoundPage = lazy(() =>
  import("@/pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage })),
);

function PageFallback() {
  return (
    <div className="space-y-4 py-8" aria-busy="true" aria-label="页面加载中">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

// /login 公开; 其余全部在 RequireAuth 之内。深链刷新的兜底在后端 SpaStaticFiles。
export function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <RootLayout />
            </RequireAuth>
          }
        >
          <Route index element={<HomePage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="roles" element={<RolesPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
