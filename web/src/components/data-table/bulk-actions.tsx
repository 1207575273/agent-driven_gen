import { Button } from "@/components/ui/button";
import type { Table } from "@tanstack/react-table";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function DataTableBulkActions<TData>({
  table,
  entityName,
  children,
}: {
  table: Table<TData>;
  entityName: string;
  children: ReactNode;
}) {
  const selectedCount = table.getFilteredSelectedRowModel().rows.length;
  if (selectedCount === 0) {
    return null;
  }
  const summary = `已选 ${selectedCount} 个${entityName}`;
  return (
    <div
      role="toolbar"
      aria-label={`${summary}的批量操作`}
      className="flex flex-wrap items-center justify-between gap-2 border-b border-primary-emphasis/25 bg-primary-subtle px-3 py-2 sm:px-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium tabular-nums">{summary}</span>
        <Button variant="ghost" size="sm" onClick={() => table.resetRowSelection()}>
          <X aria-hidden="true" />
          清除选择
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
