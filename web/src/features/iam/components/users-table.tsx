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
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const columns = useMemo(() => buildUsersColumns(canWrite), [canWrite]);

  const query = useMemo(() => toUsersListQuery(urlState), [urlState]);
  const { data, isPending } = useUsersQuery(query);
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
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
  });

  // 删除 / 筛选后当前页可能超出范围, 校正到最后一页
  const { ensurePageInRange } = urlState;
  useEffect(() => {
    if (data) {
      ensurePageInRange(pageCount);
    }
  }, [data, pageCount, ensurePageInRange]);

  const roleFacetOptions: FacetOption[] = roleOptions.map((role) => ({
    label: role.name,
    value: role.code,
  }));

  return (
    <DataTable
      table={table}
      isLoading={isPending}
      searchPlaceholder="搜索用户名 / 显示名..."
      filters={[
        { columnId: "is_active", title: "状态", options: Object.values(USER_STATUS) },
        { columnId: "roles", title: "角色", options: roleFacetOptions },
      ]}
      emptyTitle="没有用户"
      emptyDescription="换个筛选条件, 或新建一个用户。"
      bulkActions={canWrite ? <UsersBulkActions table={table} /> : null}
    />
  );
}
