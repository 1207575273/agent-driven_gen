import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Row } from "@tanstack/react-table";
import {
  KeyRound,
  MoreHorizontal,
  ShieldCheck,
  Trash2,
  UserPen,
  UserRoundCheck,
  UserRoundX,
} from "lucide-react";
import type { User } from "../api";
import { useUserMutations } from "../hooks";
import { useUsers } from "./users-provider";

// 行操作菜单: 编辑 / 分配角色 / 重置密码 / 启用停用 / 删除。
export function UsersRowActions({ row }: { row: Row<User> }) {
  const { setOpen, setCurrentRow } = useUsers();
  const { update } = useUserMutations();
  const user = row.original;
  const openDialog = (dialog: "edit" | "roles" | "password" | "delete") => {
    setCurrentRow(user);
    setOpen(dialog);
  };

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="flex h-8 w-8 p-0 data-[state=open]:bg-muted"
          aria-label={`${user.username} 的操作`}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[160px]">
        <DropdownMenuItem onClick={() => openDialog("edit")}>
          <UserPen className="size-4" />
          编辑
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openDialog("roles")}>
          <ShieldCheck className="size-4" />
          分配角色
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openDialog("password")}>
          <KeyRound className="size-4" />
          重置密码
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => update.mutate({ id: user.id, body: { is_active: !user.is_active } })}
        >
          {user.is_active ? (
            <UserRoundX className="size-4" />
          ) : (
            <UserRoundCheck className="size-4" />
          )}
          {user.is_active ? "停用" : "启用"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => openDialog("delete")}>
          <Trash2 className="size-4" />
          删除
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
