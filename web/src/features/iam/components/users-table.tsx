import { DataTable, type FacetOption } from "@/components/data-table";
import { type UrlFilterDef, getFilterValues, useTableUrlState } from "@/hooks/use-table-url-state";
import {
  type ColumnFiltersState,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useEffect, useMemo, useState } from "react";
import { type Role, USERS_SORT_KEYS, type UsersListQuery, type UsersSortKey } from "../api";
import { useUsersQuery } from "../hooks";
import { UsersBulkActions } from "./users-bulk-actions";
import { USER_STATUS, buildUsersColumns } from "./users-columns";

const DEFAULT_PAGE_SIZE = 10;
const NO_SELECTION: RowSelectionState = {};
const DEFAULT_SORTING: SortingState = [{ id: "created_at", desc: true }];

// 表格列 id <-> URL 键 <-> 后端查询参数。列 id 与后端 sort 白名单同名, 排序状态可直接透传。
const URL_FILTERS: UrlFilterDef[] = [
  { columnId: "is_active", searchKey: "is_active", type: "boolean" },
  { columnId: "roles", searchKey: "role", type: "array" },
];

function isUsersSortKey(value: string): value is UsersSortKey {
  return (USERS_SORT_KEYS as readonly string[]).includes(value);
}

// 把 react-table 状态映射成后端 UserListQuery; 纯函数, 便于单测。
export function toUsersListQuery(state: {
  pagination: PaginationState;
  sorting: SortingState;
  globalFilter: string;
  columnFilters: ColumnFiltersState;
}): UsersListQuery {
  const { pagination, sorting, globalFilter, columnFilters } = state;
  const query: UsersListQuery = {
    limit: pagination.pageSize,
    offset: pagination.pageIndex * pagination.pageSize,
  };
  const q = globalFilter.trim();
  if (q) {
    query.q = q;
  }
  const sort = sorting[0];
  if (sort && isUsersSortKey(sort.id)) {
    query.sort = sort.id;
    query.order = sort.desc ? "desc" : "asc";
  }
  const status = getFilterValues(columnFilters, "is_active");
  if (status.length === 1) {
    query.is_active = status[0] === "true";
  }
  const roles = getFilterValues(columnFilters, "roles");
  if (roles.length > 0) {
    query.role = roles;
  }
  return query;
}

interface UsersTableProps {
  roleOptions: Role[];
  canWrite: boolean;
}

// 用户表格: 服务端分页 / 过滤 / 排序(manual 模式), 状态全部同步到 URL; 多选与列显隐留在本地。
export function UsersTable({ roleOptions, canWrite }: UsersTableProps) {
  const urlState = useTableUrlState({
    defaultPageSize: DEFAULT_PAGE_SIZE,
    defaultSorting: DEFAULT_SORTING,
    columnFilters: URL_FILTERS,
  });
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const columns = useMemo(() => buildUsersColumns(canWrite), [canWrite]);
  const query = useMemo(() => toUsersListQuery(urlState), [urlState]);
  const selectionScope = JSON.stringify(query);
  const [selection, setSelection] = useState({ scope: selectionScope, rows: NO_SELECTION });
  const sameScope = selection.scope === selectionScope;
  // 批量操作只针对已经核对的本页。翻页、筛选和浏览器回退都不能沿用旧选择。
  if (!sameScope) {
    setSelection({ scope: selectionScope, rows: NO_SELECTION });
  }
  const rowSelection = sameScope ? selection.rows : NO_SELECTION;
  const { data, isPending, isPlaceholderData, isError, refetch } = useUsersQuery(query);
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
      rowSelection,
      columnVisibility,
    },
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    pageCount,
    rowCount: total,
    enableRowSelection: canWrite,
    onPaginationChange: urlState.onPaginationChange,
    onSortingChange: urlState.onSortingChange,
    onGlobalFilterChange: urlState.onGlobalFilterChange,
    onColumnFiltersChange: urlState.onColumnFiltersChange,
    onRowSelectionChange: (update) =>
      setSelection({
        scope: selectionScope,
        rows: typeof update === "function" ? update(rowSelection) : update,
      }),
    onColumnVisibilityChange: setColumnVisibility,
    getRowId: (user) => String(user.id),
    getCoreRowModel: getCoreRowModel(),
  });

  // 删除 / 筛选后当前页可能超出范围, 校正到最后一页
  const { ensurePageInRange } = urlState;
  useEffect(() => {
    if (data && !isPlaceholderData && !isError) {
      ensurePageInRange(pageCount);
    }
  }, [data, isPlaceholderData, isError, pageCount, ensurePageInRange]);

  const roleFacetOptions: FacetOption[] = roleOptions.map((role) => ({
    label: role.name,
    value: role.code,
  }));

  return (
    <DataTable
      table={table}
      label="用户列表"
      onResetFilters={urlState.resetFilters}
      isLoading={isPending}
      isUpdating={isPlaceholderData}
      error={isError ? { title: "用户列表加载失败", onRetry: () => void refetch() } : undefined}
      searchPlaceholder="搜索用户名 / 显示名..."
      filters={[
        { columnId: "is_active", title: "状态", options: Object.values(USER_STATUS) },
        { columnId: "roles", title: "角色", options: roleFacetOptions },
      ]}
      emptyTitle="没有用户"
      emptyDescription={canWrite ? "新建用户后，可在这里分配角色。" : undefined}
      bulkActions={
        canWrite && !isPlaceholderData && !isError ? <UsersBulkActions table={table} /> : null
      }
    />
  );
}
