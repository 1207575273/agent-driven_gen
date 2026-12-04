import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

// 主内容地标由应用壳提供，页面只决定内容宽度和排版。
export function Main({
  children,
  className,
  fixed,
}: { children: ReactNode; className?: string; fixed?: boolean }) {
  return (
    <div
      data-layout={fixed ? "fixed" : "auto"}
      className={cn(
        "mx-auto w-full min-w-0 max-w-[100rem] px-4 py-6 @lg/content:px-6 @3xl/content:px-8 @3xl/content:py-8 @6xl/content:px-10",
        fixed && "flex grow flex-col overflow-hidden",
        className,
      )}
    >
      {children}
    </div>
  );
}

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
    <header className="mb-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-4 border-b pb-5 @lg/content:mb-6 @lg/content:pb-6">
      <div className="min-w-0 flex-1 basis-40 border-s-[3px] border-primary ps-3.5 @lg/content:ps-5">
        <h1 className="text-[2rem] leading-[1.15] font-semibold tracking-tight @lg/content:text-[2.75rem]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-[42rem] text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
