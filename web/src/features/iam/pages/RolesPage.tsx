import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import type { Role } from "../api";
import { usePermission } from "../auth/hooks";
import { PERM } from "../auth/permissions";
import { RoleCreateDialog, RolePermissionsDialog } from "../components/RoleDialogs";
import { usePermissionsQuery, useRoleMutations, useRolesQuery } from "../hooks";

const PAGE_SIZE = 20;

interface RowActions {
  canWrite: boolean;
  onPermissions: (role: Role) => void;
  onDelete: (role: Role) => void;
}

function buildColumns({ canWrite, onPermissions, onDelete }: RowActions): ColumnDef<Role>[] {
  const columns: ColumnDef<Role>[] = [
    { accessorKey: "code", header: "编码", cell: ({ row }) => <code>{row.original.code}</code> },
    { accessorKey: "name", header: "名称" },
    {
      id: "permissions",
      header: "权限",
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.permission_codes.length === 0 ? (
            <span className="text-muted-foreground">-</span>
          ) : (
            row.original.permission_codes.map((code) => (
              <Badge key={code} variant="secondary">
                {code}
              </Badge>
            ))
          )}
        </div>
      ),
    },
    {
      accessorKey: "is_system",
      header: "类型",
      cell: ({ row }) => (
        <span className={row.original.is_system ? "" : "text-muted-foreground"}>
          {row.original.is_system ? "系统" : "自定义"}
        </span>
      ),
    },
  ];
  if (canWrite) {
    columns.push({
      id: "actions",
      header: () => <span className="block text-right">操作</span>,
      cell: ({ row }) => {
        const role = row.original;
        return (
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="sm" onClick={() => onPermissions(role)}>
              权限
            </Button>
            {role.is_system ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    <Button variant="ghost" size="sm" disabled>
                      删除
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>系统角色不可删除</TooltipContent>
              </Tooltip>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => onDelete(role)}>
                删除
              </Button>
            )}
          </div>
        );
      },
    });
  }
  return columns;
}

export function RolesPage() {
  const canWrite = usePermission(PERM.roleWrite);
  const [offset, setOffset] = useState(0);
  const roles = useRolesQuery(PAGE_SIZE, offset);
  const catalog = usePermissionsQuery(canWrite);
  const mutations = useRoleMutations();

  const [creating, setCreating] = useState(false);
  const [binding, setBinding] = useState<Role | null>(null);
  const [deleting, setDeleting] = useState<Role | null>(null);

  const columns = useMemo(
    () => buildColumns({ canWrite, onPermissions: setBinding, onDelete: setDeleting }),
    [canWrite],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">角色</h1>
        {canWrite ? (
          <Button size="sm" onClick={() => setCreating(true)}>
            新建角色
          </Button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        rows={roles.data?.items ?? []}
        total={roles.data?.total ?? 0}
        limit={PAGE_SIZE}
        offset={offset}
        onOffsetChange={setOffset}
        loading={roles.isPending}
        emptyText="还没有角色"
      />

      <RoleCreateDialog
        open={creating}
        pending={mutations.create.isPending}
        onOpenChange={setCreating}
        onSubmit={(values) =>
          mutations.create.mutate(values, { onSuccess: () => setCreating(false) })
        }
      />
      <RolePermissionsDialog
        role={binding}
        catalog={catalog.data ?? []}
        pending={mutations.setPermissions.isPending}
        onOpenChange={(open) => !open && setBinding(null)}
        onSubmit={(id, permissionCodes) =>
          mutations.setPermissions.mutate(
            { id, permissionCodes },
            { onSuccess: () => setBinding(null) },
          )
        }
      />
      <ConfirmDialog
        open={deleting !== null}
        title="删除角色"
        description={deleting ? `确定删除角色 ${deleting.name}(${deleting.code})?` : undefined}
        confirmText="删除"
        destructive
        pending={mutations.remove.isPending}
        onOpenChange={(open) => !open && setDeleting(null)}
        onConfirm={() =>
          deleting && mutations.remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }
      />
    </div>
  );
}
