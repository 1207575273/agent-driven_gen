import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounce";
import type { Table } from "@tanstack/react-table";
import { Search, X } from "lucide-react";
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
  onResetFilters?: () => void;
  searchPlaceholder?: string;
  searchKey?: string;
  filters?: FacetFilterDef[];
}

const SEARCH_INPUT_CLASS = "h-11 w-full bg-card ps-10 shadow-none @xl/table:h-10 dark:bg-card";

// 草稿与 URL 分开，防止每次键入都发请求。重置或后退需要同步回输入框。
function GlobalSearchInput<TData>({
  table,
  placeholder,
}: { table: Table<TData>; placeholder: string }) {
  const current = (table.getState().globalFilter as string | undefined) ?? "";
  const [draft, setDraft] = useState(current);
  const debounced = useDebouncedValue(draft);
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
      className={SEARCH_INPUT_CLASS}
      aria-label={placeholder}
    />
  );
}

export function DataTableToolbar<TData>({
  table,
  onResetFilters,
  searchPlaceholder = "搜索...",
  searchKey,
  filters = [],
}: DataTableToolbarProps<TData>) {
  const isFiltered =
    table.getState().columnFilters.length > 0 || Boolean(table.getState().globalFilter);
  const searchColumn = searchKey ? table.getColumn(searchKey) : undefined;

  return (
    <section
      aria-label="列表查询"
      data-slot="table-controls"
      className="flex flex-wrap items-center gap-2.5 @xl/table:gap-3"
    >
      <div className="relative min-w-0 basis-full @xl/table:max-w-sm @xl/table:flex-1 @xl/table:basis-56">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        {searchColumn ? (
          <Input
            placeholder={searchPlaceholder}
            value={(searchColumn.getFilterValue() as string | undefined) ?? ""}
            onChange={(event) => searchColumn.setFilterValue(event.target.value)}
            className={SEARCH_INPUT_CLASS}
            aria-label={searchPlaceholder}
          />
        ) : (
          <GlobalSearchInput table={table} placeholder={searchPlaceholder} />
        )}
      </div>
      <div className="flex min-w-0 flex-1 basis-full flex-wrap items-center gap-2 empty:hidden @xl/table:basis-auto">
        {filters.map(({ columnId, title, options }) => {
          const column = table.getColumn(columnId);
          if (!column || (options.length === 0 && !column.getFilterValue())) {
            return null;
          }
          return (
            <DataTableFacetedFilter
              key={columnId}
              column={column}
              title={title}
              options={options}
            />
          );
        })}
        {isFiltered && onResetFilters && (
          <Button variant="ghost" size="sm" className="h-10" onClick={onResetFilters}>
            <X aria-hidden="true" />
            重置
          </Button>
        )}
        <DataTableViewOptions table={table} />
      </div>
    </section>
  );
}
