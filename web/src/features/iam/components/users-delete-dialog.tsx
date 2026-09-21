import { ConfirmDialog } from "@/components/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { User } from "../api";
import { useUserMutations } from "../hooks";

// 删除用户: 必须输入用户名确认, 防误删。
export function UsersDeleteDialog({
  currentRow,
  open,
  onOpenChange,
}: {
  currentRow: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { remove } = useUserMutations();
  const [value, setValue] = useState("");
  const matches = value.trim() === currentRow.username;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        <span className="flex items-center gap-2 text-destructive">
          <TriangleAlert className="size-4" />
          删除用户
        </span>
      }
      desc={
        <div className="space-y-4">
          <p>
            将永久删除 <span className="font-medium text-foreground">{currentRow.username}</span>,
            该账号立即无法登录, 此操作不可撤销。
          </p>
          <Label className="flex flex-col items-start gap-1.5">
            <span>输入用户名以确认</span>
            <Input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={currentRow.username}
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
