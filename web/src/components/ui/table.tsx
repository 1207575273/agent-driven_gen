import * as React from "react"
import { cn } from "@/lib/utils"
import { ChevronsLeftRight } from "lucide-react"

function Table({ className, scrollLabel, ...props }: React.ComponentProps<"table"> & { scrollLabel?: string }) {
  const viewportRef = React.useRef<HTMLDivElement>(null)
  const hintId = React.useId()
  const [hasOverflow, setHasOverflow] = React.useState(false)

  React.useEffect(() => {
    const viewport = viewportRef.current
    const table = viewport?.firstElementChild
    if (!scrollLabel || !viewport || !table) return

    const measureOverflow = () => setHasOverflow(viewport.scrollWidth > viewport.clientWidth)
    measureOverflow()
    if (typeof ResizeObserver === "undefined") return

    // 列显隐会改变表格宽度，即使容器没有重新布局也要更新滚动提示。
    const observer = new ResizeObserver(measureOverflow)
    observer.observe(viewport)
    observer.observe(table)
    return () => observer.disconnect()
  }, [scrollLabel])

  const canScroll = Boolean(scrollLabel) && hasOverflow
  return (
    <>
      {canScroll && (
        <p id={hintId} className="flex items-center justify-end gap-1.5 border-b px-3 py-1.5 text-xs text-muted-foreground sm:px-4">
          <ChevronsLeftRight aria-hidden="true" className="size-4" />
          横向滚动查看更多列
        </p>
      )}
      <div
        ref={viewportRef}
        data-slot="table-container"
        className="relative w-full overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        role={scrollLabel ? "region" : undefined}
        aria-label={scrollLabel}
        aria-describedby={canScroll ? hintId : undefined}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: 键盘用户需要直接滚动超宽表格。
        tabIndex={canScroll ? 0 : undefined}
      >
        <table
          data-slot="table"
          className={cn("w-full caption-bottom text-sm", className)}
          {...props}
        />
      </div>
    </>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
