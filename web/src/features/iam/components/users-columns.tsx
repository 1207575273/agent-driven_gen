import { DataTableColumnHeader } from "@/components/data-table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { initials } from "@/lib/utils";
import type { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import type { User } from "../api";
import { UsersRowActions } from "./users-row-actions";

// 多面筛选的值直接就是后端 is_active 的布尔字面量, URL 上是 ?is_active=true
export const USER_STATUS = {
  active: { value: "true", label: "启用" },
  inactive: { value: "false", label: "停用" },
} as const;

export const DATE_FORMAT = "yyyy-MM-dd HH:mm";

// 列定义: canWrite 决定是否渲染多选列与行操作列。可排序列的 id 与后端 sort 白名单同名(username / display_name / is_active / created_at)。
export function buildUsersColumns(canWrite: boolean): ColumnDef<User>[] {
  const columns: ColumnDef<User>[] = [
    {
      accessorKey: "username",
      header: ({ column }) => <DataTableColumnHeader column={column} title="用户名" />,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Avatar className="size-7">
            <AvatarFallback className="text-xs">
              {initials(row.original.display_name)}
            </AvatarFallback>
          </Avatar>
          <span className="font-medium">{row.getValue("username")}</span>
        </div>
      ),
      meta: { title: "用户名" },
      enableHiding: false,
    },
    {
      accessorKey: "display_name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="显示名" />,
      cell: ({ row }) => <span>{row.getValue("display_name")}</span>,
      meta: { title: "显示名" },
    },
    {
      accessorKey: "is_active",
      header: ({ column }) => <DataTableColumnHeader column={column} title="状态" />,
      cell: ({ row }) =>
        row.original.is_active ? (
          <Badge variant="outline">{USER_STATUS.active.label}</Badge>
        ) : (
          <Badge variant="secondary" className="text-muted-foreground">
            {USER_STATUS.inactive.label}
          </Badge>
        ),
      meta: { title: "状态" },
    },
    {
      id: "roles",
      accessorFn: (row) => row.roles.map((role) => role.code),
      header: "角色",
      cell: ({ row }) =>
        row.original.roles.length ? (
          <div className="flex flex-wrap gap-1">
            {row.original.roles.map((role) => (
              <Badge key={role.code} variant="secondary" className="font-normal">
                {role.name}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">未分配</span>
        ),
      // 后端不支持按角色排序, 只支持筛选(?role=)
      enableSorting: false,
      meta: { title: "角色" },
    },
    {
      accessorKey: "created_at",
      header: ({ column }) => <DataTableColumnHeader column={column} title="创建时间" />,
      cell: ({ row }) => (
        <span className="text-muted-foreground tabular-nums">
          {format(new Date(row.getValue("created_at")), DATE_FORMAT)}
        </span>
      ),
      meta: { title: "创建时间" },
    },
  ];

  if (canWrite) {
    columns.unshift({
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="全选本页"
          className="translate-y-[2px]"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={`选择 ${row.original.username}`}
          className="translate-y-[2px]"
        />
      ),
      enableSorting: false,
      enableHiding: false,
      meta: { className: "w-10" },
    });
    columns.push({
      id: "actions",
      cell: ({ row }) => <UsersRowActions row={row} />,
      enableSorting: false,
      enableHiding: false,
      meta: { className: "w-10" },
    });
  }
  return columns;
}
