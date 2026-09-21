import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { Schemas } from "@/lib/api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

// 测试专用渲染: 每个用例独立的 QueryClient, 关闭重试; 带内存路由、Tooltip 与 Toaster(与 app/providers.tsx 对齐, 便于断言 toast 文案)。
export function renderWithProviders(ui: ReactElement, initialPath = "/") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

// 把当前路径打印出来, 用于断言导航结果。
export function LocationProbe() {
  const { pathname } = useLocation();
  return <p data-testid="location">{pathname}</p>;
}

// 任意路径都渲染同一个元素 + 路径探针, 用来测跳转。
export function ProbeRoutes({ element }: { element: ReactElement }) {
  return (
    <Routes>
      <Route
        path="*"
        element={
          <>
            {element}
            <LocationProbe />
          </>
        }
      />
    </Routes>
  );
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

// 与后端 MePublic 对齐的当前用户桩
export function makeMe(permissionCodes: string[]): Schemas["MePublic"] {
  return {
    id: 1,
    username: "admin",
    display_name: "平台管理员",
    is_active: true,
    roles: [{ id: 1, code: "platform_admin", name: "平台管理员" }],
    permission_codes: permissionCodes,
    created_at: "2026-09-21T00:00:00Z",
    updated_at: "2026-09-21T00:00:00Z",
  };
}

export const ROLES: Schemas["RolePublic"][] = [
  {
    id: 1,
    code: "platform_admin",
    name: "平台管理员",
    description: null,
    is_system: true,
    permission_codes: ["*"],
    created_at: "2026-09-21T00:00:00Z",
    updated_at: "2026-09-21T00:00:00Z",
  },
  {
    id: 2,
    code: "member",
    name: "普通成员",
    description: null,
    is_system: true,
    permission_codes: [],
    created_at: "2026-09-21T00:00:00Z",
    updated_at: "2026-09-21T00:00:00Z",
  },
];

export const PERMISSIONS: Schemas["PermissionPublic"][] = [
  { code: "*", description: "全部权限(平台管理员)", module: "iam" },
  { code: "user:read", description: "查看用户", module: "iam" },
  { code: "user:write", description: "新建 / 修改 / 停用用户", module: "iam" },
  { code: "role:read", description: "查看角色", module: "iam" },
  { code: "role:write", description: "新建 / 修改 / 删除角色", module: "iam" },
];

export function makeUser(id: number, username: string): Schemas["UserPublic"] {
  return {
    id,
    username,
    display_name: username.toUpperCase(),
    is_active: true,
    roles: [{ id: 2, code: "member", name: "普通成员" }],
    created_at: `2026-09-${String(20 + (id % 9)).padStart(2, "0")}T00:00:00Z`,
    updated_at: "2026-09-21T00:00:00Z",
  };
}
