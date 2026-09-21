import { ConfirmDialog } from "@/components/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { Role } from "../api";
import { useRoleMutations } from "../hooks";

// 删除角色: 输入角色码确认; 后端还会拒绝系统角色与仍被持有的角色, 错误经 toast 返回。
export function RolesDeleteDialog({
  currentRow,
  open,
  onOpenChange,
}: {
  currentRow: Role;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { remove } = useRoleMutations();
  const [value, setValue] = useState("");
  const matches = value.trim() === currentRow.code;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        <span className="flex items-center gap-2 text-destructive">
          <TriangleAlert className="size-4" />
          删除角色
        </span>
      }
      desc={
        <div className="space-y-4">
          <p>
            将删除 <span className="font-mono font-medium text-foreground">{currentRow.code}</span>
            。仍有用户持有的角色无法删除, 请先解除分配。
          </p>
          <Label className="flex flex-col items-start gap-1.5">
            <span>输入角色码以确认</span>
            <Input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={currentRow.code}
              className="font-mono"
            />
          </Label>
        </div>
      }
      confirmText="删除"
      destructive
      disabled={!matches}
      isLoading={remove.isPending}
      handleConfirm={() => remove.mutate(currentRow.id, { onSuccess: () => onOpenChange(false) })}
    />
  );
}
