import { useAuthToken } from "@/lib/auth-token";
import { Boxes } from "lucide-react";
import { Navigate } from "react-router-dom";
import { UserAuthForm } from "../components/user-auth-form";

const FEATURES = [
  "模块化单体, 模块内固定四层, 读一个模块就会读所有模块",
  "用户 / 角色 / 权限码开箱即用, 路由级权限守卫",
  "接口类型由 openapi 生成, 前后端契约不漂移",
];

// 登录页: 左侧品牌面板(宽屏才显示), 右侧表单。已登录直接进工作台。
export function LoginPage() {
  const token = useAuthToken();
  if (token !== null) {
    return <Navigate to="/" replace />;
  }
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="hidden flex-col justify-between border-r bg-muted p-10 lg:flex">
        <div className="flex items-center gap-2 text-lg font-medium">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Boxes className="size-4" />
          </div>
          DDD Base
        </div>
        <div className="space-y-4">
          <p className="text-lg font-medium">轻量 DDD 全栈基座</p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {FEATURES.map((feature) => (
              <li key={feature} className="flex gap-2">
                <span aria-hidden="true">-</span>
                {feature}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">
          FastAPI + SQLAlchemy 2.0 / React + shadcn/ui
        </p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Boxes className="size-4" />
            </div>
            <span className="text-lg font-medium">DDD Base</span>
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-lg font-semibold tracking-tight">登录</h1>
            <p className="text-sm text-muted-foreground">输入用户名和密码进入系统</p>
          </div>
          <UserAuthForm />
          {import.meta.env.DEV && (
            <p className="text-xs text-muted-foreground">
              开发环境默认账号 admin / admin123, 首次登录后请修改密码。
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
