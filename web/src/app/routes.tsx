import { RootLayout } from "@/app/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";

// feature 页面按路由懒加载: 每个 feature 一个 chunk, 首屏只下载布局与首页。
// 新增 feature 时照 OrdersPage 的写法加一行 lazy + 一条 Route。
const HomePage = lazy(() => import("@/pages/HomePage").then((m) => ({ default: m.HomePage })));
const OrdersPage = lazy(() =>
  import("@/features/orders/pages/OrdersPage").then((m) => ({ default: m.OrdersPage })),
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

// 声明式路由。深链刷新的兜底在后端 SpaStaticFiles。
export function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route element={<RootLayout />}>
          <Route index element={<HomePage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
