import { ThemeToggle } from "@/components/theme-toggle";
import { api, unwrap } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { NavLink, Outlet } from "react-router-dom";

const HEALTH_POLL_MS = 15_000;

// 后端在线探测: 每 15s 轮询 /health, 顶栏给一个真实的在线指示(含当前 profile)。
function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: async () => unwrap(await api.GET("/api/v1/health")),
    retry: false,
    refetchInterval: HEALTH_POLL_MS,
  });
}

function HealthIndicator() {
  const { data, isError } = useHealth();
  const online = !isError && data?.status === "ok";
  return (
    <span className="flex items-center gap-2 text-xs text-muted-foreground">
      <span
        aria-hidden
        className={cn("h-2 w-2 rounded-full", online ? "bg-primary" : "bg-destructive")}
      />
      {online ? `server online · ${data?.profile}` : "server offline"}
    </span>
  );
}

function NavItem({ to, end, children }: { to: string; end?: boolean; children: string }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "text-sm transition-colors",
          isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        )
      }
    >
      {children}
    </NavLink>
  );
}

export function RootLayout() {
  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-6">
            <span className="font-mono text-sm">ddd-base</span>
            <nav className="flex items-center gap-4">
              <NavItem to="/" end>
                主页
              </NavItem>
              <NavItem to="/orders">订单</NavItem>
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <HealthIndicator />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
