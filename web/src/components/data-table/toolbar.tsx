import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounce";
import type { Table } from "@tanstack/react-table";
import { X } from "lucide-react";
import { type ComponentType, useEffect, useRef, useState } from "react";
import { DataTableFacetedFilter } from "./faceted-filter";
import { DataTableViewOptions } from "./view-options";

export interface FacetOption {
  label: string;
  value: string;
  icon?: ComponentType<{ className?: string }>;
}

export interface FacetFilterDef {
  columnId: string;
  title: string;
  options: FacetOption[];
}

interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  searchPlaceholder?: string;
  // 指定则按该列做本地列筛选; 不指定走 globalFilter(服务端模式用这个, 由 URL 同步成 ?q=)
  searchKey?: string;
  filters?: FacetFilterDef[];
}

// 全局搜索框: 输入先落本地草稿, 防抖后再写进表格状态(=> URL => 请求), 避免每个按键都打一次接口。
function GlobalSearchInput<TData>({
  table,
  placeholder,
}: { table: Table<TData>; placeholder: string }) {
  const current = (table.getState().globalFilter as string | undefined) ?? "";
  const [draft, setDraft] = useState(current);
  const debounced = useDebouncedValue(draft);
  // 记录最后一次由本输入框推送出去的值, 用来区分"自己推的"与"外部改的"(重置 / 后退)
  const lastPushed = useRef(current);

  useEffect(() => {
    if (debounced !== lastPushed.current) {
      lastPushed.current = debounced;
      table.setGlobalFilter(debounced);
    }
  }, [debounced, table]);

  useEffect(() => {
    if (current !== lastPushed.current) {
      lastPushed.current = current;
      setDraft(current);
    }
  }, [current]);

  return (
    <Input
      placeholder={placeholder}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      className="h-8 w-[150px] lg:w-[250px]"
      aria-label={placeholder}
    />
  );
}

// 表格工具栏: 搜索框(按列或全局)+ 多面筛选 + 重置 + 列显隐。
export function DataTableToolbar<TData>({
  table,
  searchPlaceholder = "搜索...",
  searchKey,
  filters = [],
}: DataTableToolbarProps<TData>) {
  const isFiltered =
    table.getState().columnFilters.length > 0 || Boolean(table.getState().globalFilter);
  const searchColumn = searchKey ? table.getColumn(searchKey) : undefined;

  return (
    <div className="flex items-center justify-between">
      <div className="flex flex-1 flex-col-reverse items-start gap-y-2 sm:flex-row sm:items-center sm:gap-x-2">
        {searchColumn ? (
          <Input
            placeholder={searchPlaceholder}
            value={(searchColumn.getFilterValue() as string | undefined) ?? ""}
            onChange={(event) => searchColumn.setFilterValue(event.target.value)}
            className="h-8 w-[150px] lg:w-[250px]"
            aria-label={searchPlaceholder}
          />
        ) : (
          <GlobalSearchInput table={table} placeholder={searchPlaceholder} />
        )}
        <div className="flex gap-x-2">
          {filters.map((filter) => {
            const column = table.getColumn(filter.columnId);
            if (!column) {
              return null;
            }
            return (
              <DataTableFacetedFilter
                key={filter.columnId}
                column={column}
                title={filter.title}
                options={filter.options}
              />
            );
          })}
        </div>
        {isFiltered && (
          <Button
            variant="ghost"
            onClick={() => {
              table.resetColumnFilters();
              table.setGlobalFilter("");
            }}
            className="h-8 px-2 lg:px-3"
          >
            重置
            <X className="ms-2 h-4 w-4" />
          </Button>
        )}
      </div>
      <DataTableViewOptions table={table} />
    </div>
  );
}
