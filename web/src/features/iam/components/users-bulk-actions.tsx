import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTableBulkActions } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import type { Table } from "@tanstack/react-table";
import { Trash2, UserRoundCheck, UserRoundX } from "lucide-react";
import { useState } from "react";
import type { User } from "../api";
import { useIsUserBulkPending, useUserMutations } from "../hooks";

// 多选后的批量操作: 启用 / 停用直接执行, 删除要二次确认。
export function UsersBulkActions({ table }: { table: Table<User> }) {
  const { bulkUpdate, bulkRemove } = useUserMutations();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const selectedIds = table.getFilteredSelectedRowModel().rows.map((row) => row.original.id);
  const busy = useIsUserBulkPending();

  const setActive = (isActive: boolean) =>
    bulkUpdate.mutate(
      { ids: selectedIds, isActive },
      { onSettled: () => table.resetRowSelection() },
    );

  return (
    <>
      <DataTableBulkActions table={table} entityName="用户">
        {busy && <output className="text-sm text-muted-foreground">处理中</output>}
        <Button variant="outline" size="sm" disabled={busy} onClick={() => setActive(true)}>
          <UserRoundCheck className="size-4" />
          启用
        </Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => setActive(false)}>
          <UserRoundX className="size-4" />
          停用
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={busy}
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 className="size-4" />
          删除
        </Button>
      </DataTableBulkActions>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`删除 ${selectedIds.length} 个用户`}
        desc="删除后这些账号将无法登录, 且不可恢复。"
        confirmText="删除"
        destructive
        isLoading={bulkRemove.isPending}
        handleConfirm={() =>
          bulkRemove.mutate(selectedIds, {
            onSettled: () => {
              setConfirmDelete(false);
              table.resetRowSelection();
            },
          })
        }
      />
    </>
  );
}
