import { BrandDrawing, BrandMark } from "@/components/brand-mark";
import { ThemeSwitch } from "@/components/theme-switch";
import { useAuthToken } from "@/lib/auth-token";
import { Navigate, useLocation } from "react-router-dom";
import { UserAuthForm } from "../components/user-auth-form";

export function LoginPage() {
  const token = useAuthToken();
  const { state } = useLocation();
  if (token !== null) {
    const from = (state as { from?: string } | null)?.from ?? "/";
    return <Navigate to={from} replace />;
  }
  return (
    <main className="grid min-h-svh grid-rows-[auto_1fr] bg-card md:grid-cols-[47%_minmax(0,1fr)] md:grid-rows-1">
      <header
        data-slot="login-brand"
        className="flex items-center justify-between gap-3 bg-shell px-5 py-3 text-shell-foreground md:flex-col md:items-start md:justify-center md:gap-12 md:px-8 md:py-12 lg:px-14 xl:px-16"
      >
        <div className="flex min-w-0 items-center gap-3 md:flex-col md:items-start md:gap-6">
          <BrandMark />
          <div>
            <p className="text-xl leading-none font-semibold tracking-tight md:text-5xl lg:text-6xl xl:text-7xl">
              DDD Base
            </p>
            <p className="mt-1.5 text-xs text-shell-muted md:mt-4 md:text-base">
              轻量 DDD 全栈基座
            </p>
          </div>
        </div>
        <BrandDrawing className="h-14 w-auto shrink-0 md:h-auto md:w-full md:max-w-md" />
      </header>
      <section
        data-slot="login-form"
        aria-labelledby="login-heading"
        className="flex min-w-0 justify-center px-5 py-8 sm:px-8 md:items-center lg:px-14"
      >
        <div className="w-full max-w-sm">
          <div className="mb-6 md:mb-8">
            <div className="flex items-center justify-between gap-3">
              <h1
                id="login-heading"
                className="text-3xl leading-tight font-semibold tracking-tight md:text-4xl"
              >
                登录
              </h1>
              <ThemeSwitch />
            </div>
            <p className="mt-2 text-sm leading-5 text-muted-foreground">
              使用账号和密码进入工作台。
            </p>
          </div>
          <UserAuthForm />
          {import.meta.env.DEV && (
            <p className="mt-5 border-t pt-4 text-xs leading-relaxed text-muted-foreground md:mt-6">
              开发环境默认账号 admin / admin123，首次登录后请修改密码。
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
