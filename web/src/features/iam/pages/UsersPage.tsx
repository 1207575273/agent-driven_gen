import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import type { User } from "../api";
import { usePermission } from "../auth/hooks";
import { PERM } from "../auth/permissions";
import { UserCreateDialog, UserEditDialog, UserRolesDialog } from "../components/UserDialogs";
import { useAllRolesQuery, useUserMutations, useUsersQuery } from "../hooks";

const PAGE_SIZE = 20;

interface RowActions {
  canWrite: boolean;
  onEdit: (user: User) => void;
  onRoles: (user: User) => void;
  onDelete: (user: User) => void;
}

function buildColumns({ canWrite, onEdit, onRoles, onDelete }: RowActions): ColumnDef<User>[] {
  const columns: ColumnDef<User>[] = [
    { accessorKey: "username", header: "用户名" },
    { accessorKey: "display_name", header: "显示名" },
    {
      id: "roles",
      header: "角色",
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.roles.length === 0 ? (
            <span className="text-muted-foreground">-</span>
          ) : (
            row.original.roles.map((role) => (
              <Badge key={role.id} variant="secondary">
                {role.name}
              </Badge>
            ))
          )}
        </div>
      ),
    },
    {
      accessorKey: "is_active",
      header: "状态",
      cell: ({ row }) =>
        row.original.is_active ? (
          <span>启用</span>
        ) : (
          <span className="text-muted-foreground">停用</span>
        ),
    },
  ];
  if (canWrite) {
    columns.push({
      id: "actions",
      header: () => <span className="block text-right">操作</span>,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => onEdit(row.original)}>
            编辑
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onRoles(row.original)}>
            角色
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onDelete(row.original)}>
            删除
          </Button>
        </div>
      ),
    });
  }
  return columns;
}

export function UsersPage() {
  const canWrite = usePermission(PERM.userWrite);
  const [offset, setOffset] = useState(0);
  const users = useUsersQuery(PAGE_SIZE, offset);
  const roles = useAllRolesQuery(canWrite);
  const mutations = useUserMutations();

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [assigning, setAssigning] = useState<User | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);

  const columns = useMemo(
    () =>
      buildColumns({
        canWrite,
        onEdit: setEditing,
        onRoles: setAssigning,
        onDelete: setDeleting,
      }),
    [canWrite],
  );
  const roleList = roles.data?.items ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">用户</h1>
        {canWrite ? (
          <Button size="sm" onClick={() => setCreating(true)}>
            新建用户
          </Button>
        ) : null}
      </div>

      <DataTable
        columns={columns}
        rows={users.data?.items ?? []}
        total={users.data?.total ?? 0}
        limit={PAGE_SIZE}
        offset={offset}
        onOffsetChange={setOffset}
        loading={users.isPending}
        emptyText="还没有用户"
      />

      <UserCreateDialog
        open={creating}
        roles={roleList}
        pending={mutations.create.isPending}
        onOpenChange={setCreating}
        onSubmit={(values) =>
          mutations.create.mutate(values, { onSuccess: () => setCreating(false) })
        }
      />
      <UserEditDialog
        user={editing}
        pending={mutations.update.isPending}
        onOpenChange={(open) => !open && setEditing(null)}
        onSubmit={(id, body) =>
          mutations.update.mutate({ id, body }, { onSuccess: () => setEditing(null) })
        }
      />
      <UserRolesDialog
        user={assigning}
        roles={roleList}
        pending={mutations.setRoles.isPending}
        onOpenChange={(open) => !open && setAssigning(null)}
        onSubmit={(id, roleCodes) =>
          mutations.setRoles.mutate({ id, roleCodes }, { onSuccess: () => setAssigning(null) })
        }
      />
      <ConfirmDialog
        open={deleting !== null}
        title="删除用户"
        description={deleting ? `确定删除用户 ${deleting.username}? 此操作不可恢复。` : undefined}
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
