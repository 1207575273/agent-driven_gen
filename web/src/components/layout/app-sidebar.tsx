import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/features/iam/auth/hooks";
import { Boxes } from "lucide-react";
import { Link } from "react-router-dom";
import { NavGroup } from "./nav-group";
import { NavUser } from "./nav-user";
import { filterNavGroups, navGroups } from "./sidebar-data";

const APP_NAME = "DDD Base";
const APP_TAGLINE = "轻量 DDD 基座";

// 应用侧边栏: 品牌头 -> 按权限过滤后的导航分组 -> 当前用户。可折叠为图标模式(SidebarRail 拖拽 / Header 按钮)。
export function AppSidebar() {
  const { data: me } = useMe();
  const groups = filterNavGroups(navGroups, me?.permission_codes);

  return (
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link to="/">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Boxes className="size-4" />
                </div>
                <div className="grid flex-1 text-start text-sm leading-tight">
                  <span className="truncate font-semibold">{APP_NAME}</span>
                  <span className="truncate text-xs text-muted-foreground">{APP_TAGLINE}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group) => (
          <NavGroup key={group.title} {...group} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        {me ? (
          <NavUser user={me} />
        ) : (
          <div className="flex items-center gap-2 p-2">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="h-4 flex-1" />
          </div>
        )}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
