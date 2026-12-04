import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function Header({ children, className }: { children?: ReactNode; className?: string }) {
  const { isMobile, open, openMobile } = useSidebar();
  return (
    <header
      className={cn(
        "workspace-header sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 border-b bg-card px-4 text-foreground md:h-[4.25rem] @lg/content:gap-3 @lg/content:px-6 @3xl/content:px-8 @6xl/content:px-10",
        className,
      )}
    >
      <SidebarTrigger
        className="size-9"
        aria-label="切换侧栏"
        aria-expanded={isMobile ? openMobile : open}
      />
      {children}
    </header>
  );
}
