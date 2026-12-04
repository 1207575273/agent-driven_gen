import type {
  ColumnFiltersState,
  OnChangeFn,
  PaginationState,
  SortingState,
  Updater,
} from "@tanstack/react-table";
import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

// 表格状态 <-> URL 查询串 双向同步(照 satnaing/shadcn-admin 的 use-table-url-state 思路)。
// 分页 / 排序 / 搜索 / 多面筛选全部落在 URL 上: 刷新、后退、分享链接都能还原; 默认值不写进 URL, 保持地址干净。
//   ?page=2&size=20&q=al&sort=username&order=desc&is_active=true&role=member&role=admin
// 改排序 / 搜索 / 筛选时页码归零(回到第一页), 与服务端分页的语义一致。

export type UrlFilterType = "string" | "array" | "boolean";

export interface UrlFilterDef {
  // react-table 的列 id
  columnId: string;
  // URL 上的键(通常等于后端查询参数名)
  searchKey: string;
  // string: 单值; array / boolean: 多值(boolean 的值是 "true" / "false" 字符串, 由调用方转成布尔)
  type: UrlFilterType;
}

export interface TableUrlStateOptions {
  defaultPageSize?: number;
  // URL 没有 sort 时采用的排序(不写入 URL)
  defaultSorting?: SortingState;
  columnFilters?: UrlFilterDef[];
  // 全局搜索的 URL 键; 传 false 关闭
  globalFilter?: { searchKey: string } | false;
}

export interface TableUrlState {
  pagination: PaginationState;
  onPaginationChange: OnChangeFn<PaginationState>;
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
  globalFilter: string;
  onGlobalFilterChange: OnChangeFn<string>;
  columnFilters: ColumnFiltersState;
  onColumnFiltersChange: OnChangeFn<ColumnFiltersState>;
  // 数据加载后校正: 当前页超出总页数时跳到最后一页
  ensurePageInRange: (pageCount: number) => void;
  // 清掉搜索和筛选，回到第一页，保留每页条数和排序。
  resetFilters: () => void;
  // 清掉本 hook 管理的全部键。
  reset: () => void;
}

const KEY_PAGE = "page";
const KEY_SIZE = "size";
const KEY_SORT = "sort";
const KEY_ORDER = "order";
const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_GLOBAL_KEY = "q";

function resolveUpdater<T>(updater: Updater<T>, current: T): T {
  return typeof updater === "function" ? (updater as (old: T) => T)(current) : updater;
}

function parsePositiveInt(raw: string | null): number | null {
  if (raw === null) {
    return null;
  }
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function setOrDelete(params: URLSearchParams, key: string, value: string | null): void {
  if (value === null || value === "") {
    params.delete(key);
    return;
  }
  params.set(key, value);
}

export function useTableUrlState(options: TableUrlStateOptions = {}): TableUrlState {
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultPageSize = options.defaultPageSize ?? DEFAULT_PAGE_SIZE;
  const defaultSorting = options.defaultSorting ?? [];
  const filterDefs = useMemo(() => options.columnFilters ?? [], [options.columnFilters]);
  const globalKey =
    options.globalFilter === false ? null : (options.globalFilter?.searchKey ?? DEFAULT_GLOBAL_KEY);

  const pagination = useMemo<PaginationState>(
    () => ({
      pageIndex: (parsePositiveInt(searchParams.get(KEY_PAGE)) ?? 1) - 1,
      pageSize: parsePositiveInt(searchParams.get(KEY_SIZE)) ?? defaultPageSize,
    }),
    [searchParams, defaultPageSize],
  );

  const sorting = useMemo<SortingState>(() => {
    const sort = searchParams.get(KEY_SORT);
    if (!sort) {
      return defaultSorting;
    }
    return [{ id: sort, desc: searchParams.get(KEY_ORDER) === "desc" }];
  }, [searchParams, defaultSorting]);

  const globalFilter = globalKey ? (searchParams.get(globalKey) ?? "") : "";

  const columnFilters = useMemo<ColumnFiltersState>(
    () =>
      filterDefs.flatMap((def) => {
        const values = searchParams.getAll(def.searchKey).filter((value) => value !== "");
        if (values.length === 0) {
          return [];
        }
        return [{ id: def.columnId, value: def.type === "string" ? values[0] : values }];
      }),
    [searchParams, filterDefs],
  );

  const update = useCallback(
    (mutate: (next: URLSearchParams) => void) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          mutate(next);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const onPaginationChange = useCallback<OnChangeFn<PaginationState>>(
    (updater) => {
      const next = resolveUpdater(updater, pagination);
      update((params) => {
        setOrDelete(params, KEY_PAGE, next.pageIndex > 0 ? String(next.pageIndex + 1) : null);
        setOrDelete(
          params,
          KEY_SIZE,
          next.pageSize !== defaultPageSize ? String(next.pageSize) : null,
        );
      });
    },
    [pagination, update, defaultPageSize],
  );

  const onSortingChange = useCallback<OnChangeFn<SortingState>>(
    (updater) => {
      const first = resolveUpdater(updater, sorting)[0];
      update((params) => {
        setOrDelete(params, KEY_SORT, first?.id ?? null);
        setOrDelete(params, KEY_ORDER, first ? (first.desc ? "desc" : "asc") : null);
        params.delete(KEY_PAGE);
      });
    },
    [sorting, update],
  );

  const onGlobalFilterChange = useCallback<OnChangeFn<string>>(
    (updater) => {
      if (!globalKey) {
        return;
      }
      const next = resolveUpdater(updater, globalFilter);
      update((params) => {
        setOrDelete(params, globalKey, next.trim());
        params.delete(KEY_PAGE);
      });
    },
    [globalKey, globalFilter, update],
  );

  const onColumnFiltersChange = useCallback<OnChangeFn<ColumnFiltersState>>(
    (updater) => {
      const next = resolveUpdater(updater, columnFilters);
      update((params) => {
        for (const def of filterDefs) {
          params.delete(def.searchKey);
          const filter = next.find((item) => item.id === def.columnId);
          if (!filter || filter.value === undefined || filter.value === null) {
            continue;
          }
          const values = Array.isArray(filter.value) ? filter.value : [filter.value];
          for (const value of values) {
            if (value !== "" && value !== undefined && value !== null) {
              params.append(def.searchKey, String(value));
            }
          }
        }
        params.delete(KEY_PAGE);
      });
    },
    [columnFilters, filterDefs, update],
  );

  const ensurePageInRange = useCallback(
    (pageCount: number) => {
      if (pageCount <= 0 || pagination.pageIndex < pageCount) {
        return;
      }
      update((params) => setOrDelete(params, KEY_PAGE, pageCount > 1 ? String(pageCount) : null));
    },
    [pagination.pageIndex, update],
  );

  const clearFilterParams = useCallback(
    (params: URLSearchParams) => {
      params.delete(KEY_PAGE);
      if (globalKey) {
        params.delete(globalKey);
      }
      for (const def of filterDefs) {
        params.delete(def.searchKey);
      }
    },
    [globalKey, filterDefs],
  );

  // 一次更新完成清除，避免两次导航都从旧查询串复制参数。
  const resetFilters = useCallback(() => update(clearFilterParams), [clearFilterParams, update]);
  const reset = useCallback(() => {
    update((params) => {
      clearFilterParams(params);
      for (const key of [KEY_SIZE, KEY_SORT, KEY_ORDER]) {
        params.delete(key);
      }
    });
  }, [clearFilterParams, update]);

  return {
    pagination,
    onPaginationChange,
    sorting,
    onSortingChange,
    globalFilter,
    onGlobalFilterChange,
    columnFilters,
    onColumnFiltersChange,
    ensurePageInRange,
    resetFilters,
    reset,
  };
}

// 从 react-table 的列筛选状态里取某列的多值(faceted filter 存的是字符串数组)。
export function getFilterValues(filters: ColumnFiltersState, columnId: string): string[] {
  const filter = filters.find((item) => item.id === columnId);
  if (!filter || filter.value === undefined || filter.value === null) {
    return [];
  }
  return (Array.isArray(filter.value) ? filter.value : [filter.value]).map(String);
}
