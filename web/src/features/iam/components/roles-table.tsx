import { DataTable } from "@/components/data-table";
import { type UrlFilterDef, getFilterValues, useTableUrlState } from "@/hooks/use-table-url-state";
import {
  type ColumnFiltersState,
  type PaginationState,
  type SortingState,
  type VisibilityState,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useEffect, useMemo, useState } from "react";
import { ROLES_SORT_KEYS, type RolesListQuery, type RolesSortKey } from "../api";
import { useRolesQuery } from "../hooks";
import { ROLE_KIND, buildRolesColumns } from "./roles-columns";

const DEFAULT_PAGE_SIZE = 10;

const URL_FILTERS: UrlFilterDef[] = [
  { columnId: "is_system", searchKey: "is_system", type: "boolean" },
];

function isRolesSortKey(value: string): value is RolesSortKey {
  return (ROLES_SORT_KEYS as readonly string[]).includes(value);
}

// react-table 状态 -> 后端 RoleListQuery; 纯函数。
export function toRolesListQuery(state: {
  pagination: PaginationState;
  sorting: SortingState;
  globalFilter: string;
  columnFilters: ColumnFiltersState;
}): RolesListQuery {
  const { pagination, sorting, globalFilter, columnFilters } = state;
  const query: RolesListQuery = {
    limit: pagination.pageSize,
    offset: pagination.pageIndex * pagination.pageSize,
  };
  const q = globalFilter.trim();
  if (q) {
    query.q = q;
  }
  const sort = sorting[0];
  if (sort && isRolesSortKey(sort.id)) {
    query.sort = sort.id;
    query.order = sort.desc ? "desc" : "asc";
  }
  const kind = getFilterValues(columnFilters, "is_system");
  if (kind.length === 1) {
    query.is_system = kind[0] === "true";
  }
  return query;
}

// 角色表格: 服务端分页 / 过滤 / 排序, 状态同步到 URL。
export function RolesTable({ canWrite }: { canWrite: boolean }) {
  const urlState = useTableUrlState({
    defaultPageSize: DEFAULT_PAGE_SIZE,
    columnFilters: URL_FILTERS,
  });
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const columns = useMemo(() => buildRolesColumns(canWrite), [canWrite]);

  const query = useMemo(() => toRolesListQuery(urlState), [urlState]);
  const { data, isPending, isPlaceholderData, isError, refetch } = useRolesQuery(query);
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / urlState.pagination.pageSize));

  const table = useReactTable({
    data: data?.items ?? [],
    columns,
    state: {
      pagination: urlState.pagination,
      sorting: urlState.sorting,
      globalFilter: urlState.globalFilter,
      columnFilters: urlState.columnFilters,
      columnVisibility,
    },
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    pageCount,
    rowCount: total,
    onPaginationChange: urlState.onPaginationChange,
    onSortingChange: urlState.onSortingChange,
    onGlobalFilterChange: urlState.onGlobalFilterChange,
    onColumnFiltersChange: urlState.onColumnFiltersChange,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
  });

  const { ensurePageInRange } = urlState;
  useEffect(() => {
    if (data && !isPlaceholderData && !isError) {
      ensurePageInRange(pageCount);
    }
  }, [data, isPlaceholderData, isError, pageCount, ensurePageInRange]);

  return (
    <DataTable
      table={table}
      label="角色列表"
      onResetFilters={urlState.resetFilters}
      isLoading={isPending}
      isUpdating={isPlaceholderData}
      error={isError ? { title: "角色列表加载失败", onRetry: () => void refetch() } : undefined}
      searchPlaceholder="搜索角色码 / 名称..."
      filters={[{ columnId: "is_system", title: "类型", options: Object.values(ROLE_KIND) }]}
      emptyTitle="没有角色"
      emptyDescription="新建一个角色并绑定权限码。"
    />
  );
}
