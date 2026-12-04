import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useState } from "react";
import type { User } from "../api";
import { useUserMutations } from "../hooks";
import { type RoleCatalog, RoleOptions } from "./role-options";

interface UsersRolesDialogProps {
  currentRow: User;
  roleCatalog: RoleCatalog;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UsersRolesDialog({
  currentRow,
  roleCatalog,
  open,
  onOpenChange,
}: UsersRolesDialogProps) {
  const { setRoles } = useUserMutations();
  const [selected, setSelected] = useState<string[]>(currentRow.roles.map((role) => role.code));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="pe-8 text-start">
          <DialogTitle>分配角色</DialogTitle>
          <DialogDescription className="[overflow-wrap:anywhere]">
            <span className="font-medium text-foreground">{currentRow.display_name}</span>{" "}
            <span>@{currentRow.username}</span>
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <RoleOptions catalog={roleCatalog} selectedCodes={selected} onChange={setSelected} />
        </DialogBody>
        <DialogFooter className="flex-row flex-wrap justify-end border-t pt-3">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            type="button"
            disabled={roleCatalog.status !== "ready" || setRoles.isPending}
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
