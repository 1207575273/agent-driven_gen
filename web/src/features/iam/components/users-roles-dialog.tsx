import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import type { Role, User } from "../api";
import { useUserMutations } from "../hooks";

interface UsersRolesDialogProps {
  currentRow: User;
  roles: Role[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// 分配角色: 勾选后整体替换。
export function UsersRolesDialog({ currentRow, roles, open, onOpenChange }: UsersRolesDialogProps) {
  const { setRoles } = useUserMutations();
  const [selected, setSelected] = useState<string[]>(currentRow.roles.map((role) => role.code));

  const toggle = (code: string, checked: boolean) =>
    setSelected((previous) =>
      checked ? [...previous, code] : previous.filter((item) => item !== code),
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-start">
          <DialogTitle>分配角色</DialogTitle>
          <DialogDescription>
            为 <span className="font-medium text-foreground">{currentRow.display_name}</span>{" "}
            选择角色, 保存后立即生效。
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 rounded-md border p-3">
          {roles.map((role) => (
            <div key={role.code} className="flex items-center gap-2 text-sm">
              <Checkbox
                id={`assign-role-${role.code}`}
                checked={selected.includes(role.code)}
                onCheckedChange={(value) => toggle(role.code, !!value)}
              />
              <Label htmlFor={`assign-role-${role.code}`} className="font-normal">
                {role.name}
                <span className="font-mono text-xs text-muted-foreground">{role.code}</span>
              </Label>
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            type="button"
            disabled={setRoles.isPending}
            onClick={() =>
              setRoles.mutate(
                { id: currentRow.id, roleCodes: selected },
                { onSuccess: () => onOpenChange(false) },
              )
            }
          >
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
