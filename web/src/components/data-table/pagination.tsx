import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, getPageNumbers } from "@/lib/utils";
import type { Table } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

const PAGE_SIZES = [10, 20, 30, 50];

// 分页器: "第 x-y 条, 共 total 条" / 每页条数 / 页码按钮 / 首尾页。
// total 来自 table.getRowCount(): 服务端模式下是 useReactTable 传入的 rowCount, 本地模式下是过滤后的行数。
export function DataTablePagination<TData>({
  table,
  isUpdating = false,
  hasError = false,
  className,
}: { table: Table<TData>; isUpdating?: boolean; hasError?: boolean; className?: string }) {
  const { pageIndex, pageSize } = table.getState().pagination;
  const currentPage = pageIndex + 1;
  const totalPages = Math.max(table.getPageCount(), 1);
  const total = table.getRowCount();
  const rowsOnPage = table.getRowModel().rows.length;
  const from = rowsOnPage === 0 ? 0 : pageIndex * pageSize + 1;
  const to = rowsOnPage === 0 ? 0 : Math.min(pageIndex * pageSize + rowsOnPage, total);
  const pageNumbers = getPageNumbers(currentPage, totalPages);
  const rangeLabel = total === 0 ? "共 0 条" : `第 ${from}-${to} 条, 共 ${total} 条`;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-t px-3 py-3 sm:px-4 @2xl/table:flex-row @2xl/table:items-center @2xl/table:justify-between",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        {!hasError && (
          <output className="text-sm text-muted-foreground tabular-nums">
            {isUpdating ? "正在加载本页" : rangeLabel}
          </output>
        )}
        <div className="flex items-center gap-2">
          <p className={cn("text-sm font-medium", !hasError && "hidden sm:block")}>每页</p>
          <Select value={`${pageSize}`} onValueChange={(value) => table.setPageSize(Number(value))}>
            <SelectTrigger className="h-8 w-[70px]" aria-label="每页条数">
              <SelectValue>{pageSize}</SelectValue>
            </SelectTrigger>
            <SelectContent side="top">
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={`${size}`}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {hasError && table.getCanPreviousPage() && (
        <Button variant="outline" size="sm" onClick={() => table.setPageIndex(0)}>
          回到第一页
        </Button>
      )}
      {!hasError && total > 0 && (
        <nav aria-label="列表分页" className="flex flex-wrap items-center gap-1.5">
          <div className="me-1 hidden text-sm @3xl/table:block">
            第 {currentPage} / {totalPages} 页
          </div>
          <Button
            variant="outline"
            className="hidden size-8 p-0 @md/content:flex"
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
            aria-label="第一页"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="size-8 p-0"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="上一页"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {pageNumbers.map((pageNumber, index) =>
            pageNumber === "..." ? (
              <span
                key={`ellipsis-${index === 1 ? "start" : "end"}`}
                className="px-1 text-sm text-muted-foreground"
              >
                ...
              </span>
            ) : (
              <Button
                key={pageNumber}
                variant={currentPage === pageNumber ? "default" : "outline"}
                className="h-8 min-w-8 px-2"
                onClick={() => table.setPageIndex(pageNumber - 1)}
                aria-label={`第 ${pageNumber} 页`}
                aria-current={currentPage === pageNumber ? "page" : undefined}
              >
                {pageNumber}
              </Button>
            ),
          )}
          <Button
            variant="outline"
            className="size-8 p-0"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="下一页"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="hidden size-8 p-0 @md/content:flex"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
            aria-label="最后一页"
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </nav>
      )}
    </div>
  );
}
