import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLogout, useMe, usePermission } from "@/features/iam/auth/hooks";
import { PERM } from "@/features/iam/auth/permissions";
import { ChangePasswordDialog } from "@/features/iam/components/ChangePasswordDialog";
import { cn } from "@/lib/utils";
import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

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

// 顶栏当前用户菜单: 改密码 / 退出
function UserMenu() {
  const { data: me } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  const [changing, setChanging] = useState(false);

  if (!me) {
    return null;
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="gap-1">
            {me.display_name}
            <ChevronDownIcon className="size-4 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel className="font-normal text-muted-foreground">
            {me.username}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setChanging(true)}>修改密码</DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              logout();
              navigate("/login", { replace: true });
            }}
          >
            退出登录
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ChangePasswordDialog open={changing} onOpenChange={setChanging} />
    </>
  );
}

export function RootLayout() {
  const canReadUsers = usePermission(PERM.userRead);
  const canReadRoles = usePermission(PERM.roleRead);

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
              {canReadUsers ? <NavItem to="/users">用户</NavItem> : null}
              {canReadRoles ? <NavItem to="/roles">角色</NavItem> : null}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <UserMenu />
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
