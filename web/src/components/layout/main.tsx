import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

// 页面内容区: 固定内边距, 宽屏下居中限宽; fixed 时撑满高度用于表格页。
export function Main({
  children,
  className,
  fixed,
}: { children: ReactNode; className?: string; fixed?: boolean }) {
  return (
    <main
      data-layout={fixed ? "fixed" : "auto"}
      className={cn(
        "px-4 py-6",
        fixed && "flex grow flex-col overflow-hidden",
        "@7xl/content:mx-auto @7xl/content:w-full @7xl/content:max-w-7xl",
        className,
      )}
    >
      {children}
    </main>
  );
}

// 页面标题行: 标题 + 说明 + 右侧主操作。
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
