import { NavigationProgress } from "@/components/navigation-progress";
import { ProfileDropdown } from "@/components/profile-dropdown";
import { Search } from "@/components/search";
import { ThemeSwitch } from "@/components/theme-switch";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { SearchProvider } from "@/context/search-provider";
import { Outlet } from "react-router-dom";
import { AppSidebar } from "./app-sidebar";
import { Breadcrumbs } from "./breadcrumbs";
import { Header } from "./header";

// 登录后的应用壳: 侧边栏 + 粘性 Header + 内容区。页面只需渲染自己的 Main。
export function AuthenticatedLayout() {
  return (
    <SearchProvider>
      <SidebarProvider>
        <NavigationProgress />
        <AppSidebar />
        <SidebarInset className="@container/content flex min-h-svh flex-col">
          <Header>
            <Breadcrumbs />
            <div className="ms-auto flex items-center gap-2 sm:gap-3">
              <Search />
              <ThemeSwitch />
              <ProfileDropdown />
            </div>
          </Header>
          <Outlet />
        </SidebarInset>
      </SidebarProvider>
    </SearchProvider>
  );
}
