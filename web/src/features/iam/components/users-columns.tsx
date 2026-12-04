import { DataTableColumnHeader } from "@/components/data-table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn, initials } from "@/lib/utils";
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
          <Avatar aria-hidden="true" className="hidden size-7 @lg/table:flex">
            <AvatarFallback className="text-xs">
              {initials(row.original.display_name)}
            </AvatarFallback>
          </Avatar>
          <span className="max-w-20 whitespace-normal font-medium [overflow-wrap:anywhere] @lg/table:max-w-40">
            {row.getValue("username")}
          </span>
        </div>
      ),
      meta: { title: "用户名" },
      enableHiding: false,
    },
    {
      accessorKey: "display_name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="显示名" />,
      cell: ({ row }) => (
        <span className="block max-w-20 whitespace-normal [overflow-wrap:anywhere] @lg/table:max-w-40">
          {row.getValue("display_name")}
        </span>
      ),
      meta: { title: "显示名" },
    },
    {
      accessorKey: "is_active",
      header: ({ column }) => <DataTableColumnHeader column={column} title="状态" />,
      cell: ({ row }) => {
        const isActive = row.original.is_active;
        return (
          <span
            className={cn(
              "-mx-1 inline-flex rounded-sm px-1 py-0.5 text-xs @lg/table:mx-0 @lg/table:px-1.5",
              isActive
                ? "bg-success-subtle font-medium text-success"
                : "bg-muted text-muted-foreground",
            )}
          >
            {isActive ? USER_STATUS.active.label : USER_STATUS.inactive.label}
          </span>
        );
      },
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
              <Badge
                key={role.code}
                variant="secondary"
                className="max-w-48 text-start whitespace-normal font-normal [overflow-wrap:anywhere]"
              >
                {role.name}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">未分配</span>
        ),
      // 后端不支持按角色排序, 只支持筛选(?role=)
      enableSorting: false,
      meta: { title: "角色", className: "min-w-32" },
    },
    {
      accessorKey: "created_at",
      header: ({ column }) => <DataTableColumnHeader column={column} title="创建时间" />,
      cell: ({ row }) => (
        <time dateTime={row.original.created_at} className="text-muted-foreground tabular-nums">
          {format(new Date(row.original.created_at), DATE_FORMAT)}
        </time>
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
      meta: { className: "w-10 px-1.5 sm:px-2", pinEnd: true },
    });
  }
  return columns;
}
