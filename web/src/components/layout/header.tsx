import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { type ReactNode, useEffect, useState } from "react";

const SHADOW_SCROLL_THRESHOLD = 10;

// 粘性顶栏: 左侧折叠按钮 + 面包屑, 右侧由调用方放搜索 / 主题 / 头像。滚动后加一条阴影与毛玻璃底。
export function Header({ children, className }: { children?: ReactNode; className?: string }) {
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const onScroll = () => setOffset(document.body.scrollTop || document.documentElement.scrollTop);
    document.addEventListener("scroll", onScroll, { passive: true });
    return () => document.removeEventListener("scroll", onScroll);
  }, []);

  const scrolled = offset > SHADOW_SCROLL_THRESHOLD;
  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-16 w-full",
        scrolled ? "shadow-sm" : "shadow-none",
        className,
      )}
    >
      <div
        className={cn(
          "relative flex h-full items-center gap-3 border-b bg-background px-4 sm:gap-4",
          scrolled && "bg-background/80 backdrop-blur",
        )}
      >
        <SidebarTrigger variant="outline" className="max-md:scale-125" />
        <Separator orientation="vertical" className="h-6" />
        {children}
      </div>
    </header>
  );
}
