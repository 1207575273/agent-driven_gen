import { TooltipProvider } from "@/components/ui/tooltip";
import type { Schemas } from "@/lib/api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";

// 测试专用渲染: 每个用例独立的 QueryClient, 关闭重试避免失败用例拖慢; 带内存路由与 Tooltip 上下文
// (与 app/providers.tsx 对齐, 页面里的 Tooltip 才能渲染)。
export function renderWithProviders(ui: ReactElement, initialPath = "/") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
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
