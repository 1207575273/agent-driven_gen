import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { type Table as TanstackTable, flexRender } from "@tanstack/react-table";
import { Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { DataTablePagination } from "./pagination";
import { DataTableToolbar, type FacetFilterDef } from "./toolbar";

const SKELETON_ROWS = 5;

interface DataTableProps<TData> {
  table: TanstackTable<TData>;
  isLoading?: boolean;
  searchKey?: string;
  searchPlaceholder?: string;
  filters?: FacetFilterDef[];
  emptyTitle?: string;
  emptyDescription?: string;
  bulkActions?: ReactNode;
}

// 通用表格外壳: 工具栏 + 表头表体 + 分页 + 批量操作条; 列定义、状态都由调用方通过 table 实例传入。
export function DataTable<TData>({
  table,
  isLoading = false,
  searchKey,
  searchPlaceholder,
  filters,
  emptyTitle = "暂无数据",
  emptyDescription,
  bulkActions,
}: DataTableProps<TData>) {
  const columnCount = table.getAllLeafColumns().length;
  const rows = table.getRowModel().rows;

  return (
    <div className={cn("flex flex-1 flex-col gap-4", "max-sm:has-[div[role=toolbar]]:mb-16")}>
      <DataTableToolbar
        table={table}
        searchKey={searchKey}
        searchPlaceholder={searchPlaceholder}
        filters={filters}
      />
      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="group/row">
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    className={cn("bg-background", header.column.columnDef.meta?.className)}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <TableRow key={`skeleton-${index + 1}`}>
                  <TableCell colSpan={columnCount}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length ? (
              rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  className="group/row"
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className={cn(cell.column.columnDef.meta?.className)}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24">
                  <EmptyState
                    icon={Inbox}
                    title={emptyTitle}
                    description={emptyDescription}
                    className="py-6"
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} className="mt-auto" />
      {bulkActions}
    </div>
  );
}
