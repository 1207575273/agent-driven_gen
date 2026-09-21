import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Row } from "@tanstack/react-table";
import { KeyRound, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { Role } from "../api";
import { useRoles } from "./roles-provider";

export function RolesRowActions({ row }: { row: Row<Role> }) {
  const { setOpen, setCurrentRow } = useRoles();
  const role = row.original;
  const openDialog = (dialog: "edit" | "permissions" | "delete") => {
    setCurrentRow(role);
    setOpen(dialog);
  };
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="flex h-8 w-8 p-0 data-[state=open]:bg-muted"
          aria-label={`${role.code} 的操作`}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[180px]">
        <DropdownMenuItem onClick={() => openDialog("edit")}>
          <Pencil className="size-4" />
          编辑
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openDialog("permissions")}>
          <KeyRound className="size-4" />
          绑定权限
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={role.is_system}
          onClick={() => openDialog("delete")}
        >
          <Trash2 className="size-4" />
          {role.is_system ? "系统角色不可删除" : "删除"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
