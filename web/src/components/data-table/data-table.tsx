import { EmptyState } from "@/components/empty-state";
import { RequestError } from "@/components/request-error";
import { Button } from "@/components/ui/button";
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
import type { ReactNode } from "react";
import { DataTablePagination } from "./pagination";
import { DataTableToolbar, type FacetFilterDef } from "./toolbar";

const SKELETON_ROWS = 5;
const PINNED_CELL = "sticky end-0 z-10 border-s";
const CELL_GUTTER = "px-2 @lg/table:px-4";

interface DataTableProps<TData> {
  table: TanstackTable<TData>;
  label: string;
  onResetFilters: () => void;
  isLoading?: boolean;
  isUpdating?: boolean;
  error?: { title: string; onRetry: () => void };
  searchKey?: string;
  searchPlaceholder?: string;
  filters?: FacetFilterDef[];
  emptyTitle?: string;
  emptyDescription?: string;
  bulkActions?: ReactNode;
}

function RecordTable<TData>({
  table,
  label,
  isLoading,
  isUpdating,
}: { table: TanstackTable<TData>; label: string; isLoading: boolean; isUpdating: boolean }) {
  const columnCount = table.getVisibleLeafColumns().length;
  const rows = table.getRowModel().rows;

  return (
    // 保留上一批数据帮助定位，防止对正在更新的旧行操作。
    <div inert={isLoading || isUpdating || undefined} className={cn(isUpdating && "opacity-60")}>
      <Table aria-label={label} scrollLabel={`横向滚动${label}`}>
        <TableHeader className="bg-muted">
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id} className="hover:bg-transparent">
              {group.headers.map((header) => {
                const meta = header.column.columnDef.meta;
                const sort = header.column.getIsSorted();
                return (
                  <TableHead
                    key={header.id}
                    scope="col"
                    colSpan={header.colSpan}
                    aria-sort={sort ? (sort === "asc" ? "ascending" : "descending") : undefined}
                    className={cn(
                      "h-11 text-xs font-semibold text-muted-foreground",
                      CELL_GUTTER,
                      meta?.pinEnd && `${PINNED_CELL} bg-muted`,
                      meta?.className,
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {isLoading &&
            Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <TableRow key={`skeleton-${index + 1}`}>
                <TableCell colSpan={columnCount} className="px-4 py-3">
                  <Skeleton className="h-5 w-full" />
                </TableCell>
              </TableRow>
            ))}
          {!isLoading &&
            rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() && "selected"}
                className="group/row data-[state=selected]:bg-primary-subtle"
              >
                {row.getVisibleCells().map((cell) => {
                  const meta = cell.column.columnDef.meta;
                  return (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        CELL_GUTTER,
                        meta?.pinEnd &&
                          `${PINNED_CELL} bg-card group-hover/row:bg-muted group-data-[state=selected]/row:bg-primary-subtle`,
                        meta?.className,
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function DataTable<TData>({
  table,
  label,
  onResetFilters,
  isLoading = false,
  isUpdating = false,
  error,
  searchKey,
  searchPlaceholder,
  filters,
  emptyTitle = "暂无数据",
  emptyDescription,
  bulkActions,
}: DataTableProps<TData>) {
  const isFiltered =
    table.getState().columnFilters.length > 0 || Boolean(table.getState().globalFilter);
  const isEmpty = !error && !isLoading && !isUpdating && table.getRowModel().rows.length === 0;

  return (
    <div className="@container/table flex min-w-0 flex-col gap-3.5 @lg/content:gap-4">
      <DataTableToolbar
        table={table}
        onResetFilters={isEmpty ? undefined : onResetFilters}
        searchKey={searchKey}
        searchPlaceholder={searchPlaceholder}
        filters={filters}
      />
      <section
        aria-label={label}
        data-slot="table-results"
        className="min-w-0 overflow-hidden rounded-lg border bg-card"
      >
        <h2 className="border-b px-3 py-3 text-sm font-semibold sm:px-4 @lg/table:text-base">
          {label}
        </h2>
        {bulkActions}
        {error ? (
          <RequestError {...error} className="px-4 py-6" />
        ) : (
          <div aria-busy={isLoading || isUpdating}>
            <RecordTable
              table={table}
              label={label}
              isLoading={isLoading}
              isUpdating={isUpdating}
            />
            {isEmpty && (
              <EmptyState
                title={isFiltered ? "没有匹配的结果" : emptyTitle}
                description={isFiltered ? "可修改搜索词，或清除条件查看全部。" : emptyDescription}
                className="px-4 py-8"
                action={
                  isFiltered && (
                    <Button type="button" variant="outline" onClick={onResetFilters}>
                      清除筛选条件
                    </Button>
                  )
                }
              />
            )}
          </div>
        )}
        {isLoading ? (
          <output className="block border-t px-3 py-3 text-sm text-muted-foreground sm:px-4">
            正在加载{label}
          </output>
        ) : (
          <DataTablePagination table={table} isUpdating={isUpdating} hasError={Boolean(error)} />
        )}
      </section>
    </div>
  );
}
