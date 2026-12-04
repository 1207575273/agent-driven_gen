import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/features/iam/auth/hooks";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { NavGroup } from "./nav-group";
import { NavUser } from "./nav-user";
import { filterNavGroups, navGroups } from "./sidebar-data";

const APP_NAME = "DDD Base";

export function AppSidebar() {
  const { data: me } = useMe();
  const { isMobile, setOpenMobile } = useSidebar();
  const groups = filterNavGroups(navGroups, me?.permission_codes);

  return (
    <Sidebar collapsible="icon" variant="sidebar" className="border-sidebar-border">
      <SidebarHeader className="h-[4.25rem] shrink-0 flex-row items-center gap-1 border-b border-sidebar-border">
        <SidebarMenu className="flex-1">
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" className="gap-3" asChild>
              <Link to="/" onClick={() => setOpenMobile(false)}>
                <BrandMark className="group-data-[collapsible=icon]:size-8" />
                <div className="grid min-w-0 flex-1 gap-0.5 text-start leading-tight">
                  <span className="truncate text-base font-semibold tracking-tight">
                    {APP_NAME}
                  </span>
                  <span className="truncate text-xs text-shell-muted">管理控制台</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {isMobile && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="关闭侧栏"
            className="text-shell-muted hover:bg-shell-raised hover:text-shell-foreground focus-visible:ring-shell-focus"
            onClick={() => setOpenMobile(false)}
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="主导航" className="flex flex-col gap-5 py-5">
          {groups.map((group) => (
            <NavGroup key={group.title} {...group} />
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border py-3">
        {me ? (
          <NavUser user={me} />
        ) : (
          <div className="flex items-center gap-2 p-2">
            <Skeleton className="size-8 shrink-0 rounded-md bg-shell-raised" />
            <Skeleton className="h-4 flex-1 bg-shell-raised" />
          </div>
        )}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
