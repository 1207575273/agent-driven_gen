import { DataTableColumnHeader } from "@/components/data-table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { Lock } from "lucide-react";
import type { Role } from "../api";
import { ALL_PERMISSIONS } from "../auth/permissions";
import { RolesRowActions } from "./roles-row-actions";

const DATE_FORMAT = "yyyy-MM-dd HH:mm";

// 类型筛选: 值是后端 is_system 的布尔字面量, URL 上是 ?is_system=true
export const ROLE_KIND = {
  system: { value: "true", label: "系统角色" },
  custom: { value: "false", label: "自定义" },
} as const;

export function buildRolesColumns(canWrite: boolean): ColumnDef<Role>[] {
  const columns: ColumnDef<Role>[] = [
    {
      accessorKey: "code",
      header: ({ column }) => <DataTableColumnHeader column={column} title="角色码" />,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="max-w-40 rounded-sm bg-muted px-1.5 py-0.5 font-mono text-xs whitespace-normal [overflow-wrap:anywhere]">
            {row.getValue("code")}
          </span>
          {row.original.is_system && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Lock className="size-3.5 text-muted-foreground" aria-label="系统角色" />
              </TooltipTrigger>
              <TooltipContent>系统角色, 由种子迁移创建, 不可删除</TooltipContent>
            </Tooltip>
          )}
        </div>
      ),
      meta: { title: "角色码" },
      enableHiding: false,
    },
    {
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="名称" />,
      cell: ({ row }) => <span className="font-medium">{row.getValue("name")}</span>,
      meta: { title: "名称" },
    },
    {
      accessorKey: "description",
      header: "说明",
      cell: ({ row }) => (
        <span
          title={row.original.description ?? undefined}
          className="line-clamp-2 max-w-xs whitespace-normal text-muted-foreground"
        >
          {row.original.description ?? "-"}
        </span>
      ),
      enableSorting: false,
      meta: { title: "说明" },
    },
    {
      id: "permissions",
      accessorFn: (row) => row.permission_codes.length,
      // 权限数是派生值, 后端不支持按它排序
      header: "权限",
      enableSorting: false,
      cell: ({ row }) => {
        const codes = row.original.permission_codes;
        if (codes.includes(ALL_PERMISSIONS)) {
          return <span className="font-medium text-primary-emphasis">全部权限</span>;
        }
        return codes.length ? (
          <span className="tabular-nums">{codes.length} 项</span>
        ) : (
          <span className="text-sm text-muted-foreground">无</span>
        );
      },
      meta: { title: "权限" },
    },
    {
      // 只为"类型"多面筛选提供挂载点, 不展示(锁图标已在角色码列体现)
      accessorKey: "is_system",
      header: "类型",
      cell: () => null,
      enableSorting: false,
      enableHiding: false,
      meta: { className: "hidden" },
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
    columns.push({
      id: "actions",
      cell: ({ row }) => <RolesRowActions row={row} />,
      enableSorting: false,
      enableHiding: false,
      meta: { className: "w-10 px-1.5 sm:px-2", pinEnd: true },
    });
  }
  return columns;
}
