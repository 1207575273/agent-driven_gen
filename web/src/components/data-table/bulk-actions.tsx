import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { Table } from "@tanstack/react-table";
import { X } from "lucide-react";
import type { ReactNode } from "react";

// 选中行后底部浮出的批量操作条; 没选中就不渲染。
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
  return (
    <div
      role="toolbar"
      aria-label={`已选 ${selectedCount} 个${entityName}的批量操作`}
      className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-lg border bg-background p-2 shadow-md"
    >
      <div className="flex items-center gap-x-2">
        <Button
          variant="outline"
          size="icon"
          onClick={() => table.resetRowSelection()}
          className="size-6 rounded-full"
          aria-label="清除选择"
        >
          <X />
        </Button>
        <Separator className="h-5" orientation="vertical" />
        <div className="flex items-center gap-x-1 text-sm">
          <Badge variant="default" className="min-w-8 rounded-md">
            {selectedCount}
          </Badge>
          <span className="hidden sm:inline">个{entityName}</span>已选
        </div>
        <Separator className="h-5" orientation="vertical" />
        {children}
      </div>
    </div>
  );
}
