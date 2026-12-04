import { NavigationProgress } from "@/components/navigation-progress";
import { ProfileDropdown } from "@/components/profile-dropdown";
import { Search } from "@/components/search";
import { ThemeSwitch } from "@/components/theme-switch";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { SearchProvider } from "@/context/search-provider";
import { useRef } from "react";
import { Outlet } from "react-router-dom";
import { AppSidebar } from "./app-sidebar";
import { Breadcrumbs } from "./breadcrumbs";
import { Header } from "./header";

const MAIN_CONTENT_ID = "main-content";

export function AuthenticatedLayout() {
  const mainContent = useRef<HTMLElement>(null);

  return (
    <SearchProvider>
      <SidebarProvider>
        <a
          href={`#${MAIN_CONTENT_ID}`}
          onClick={(event) => {
            if (mainContent.current) {
              // 跳过导航只移动焦点，不能多占一条返回历史。
              event.preventDefault();
              mainContent.current.focus();
            }
          }}
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-3 focus:z-[70] focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:text-primary-emphasis focus:ring-2 focus:ring-ring"
        >
          跳到主内容
        </a>
        <NavigationProgress />
        <AppSidebar />
        <SidebarInset className="@container/content min-h-svh min-w-0">
          <Header>
            <Breadcrumbs />
            <div className="ms-auto flex shrink-0 items-center gap-1 @xl/content:gap-3">
              <Search className="@3xl/content:w-64" />
              <div className="flex items-center gap-1 @xl/content:border-s @xl/content:ps-3">
                <ThemeSwitch />
                <ProfileDropdown />
              </div>
            </div>
          </Header>
          <main
            id={MAIN_CONTENT_ID}
            ref={mainContent}
            tabIndex={-1}
            className="flex min-w-0 flex-1 flex-col outline-none"
          >
            <Outlet />
          </main>
        </SidebarInset>
      </SidebarProvider>
    </SearchProvider>
  );
}
