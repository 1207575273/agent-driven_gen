import type { Role } from "../api";
import { UsersActionDialog } from "./users-action-dialog";
import { UsersDeleteDialog } from "./users-delete-dialog";
import { UsersPasswordDialog } from "./users-password-dialog";
import { useUsers } from "./users-provider";
import { UsersRolesDialog } from "./users-roles-dialog";

// 把所有弹窗挂在页面底部, 由 UsersProvider 的状态决定开哪一个。用 key 保证换行时表单重新初始化。
export function UsersDialogs({ roles }: { roles: Role[] }) {
  const { open, setOpen, currentRow, setCurrentRow } = useUsers();
  const closeAndReset = () => {
    setOpen(null);
    setTimeout(() => setCurrentRow(null), 300);
  };

  return (
    <>
      <UsersActionDialog
        key="user-add"
        roles={roles}
        open={open === "add"}
        onOpenChange={() => setOpen(null)}
      />
      {currentRow && (
        <>
          <UsersActionDialog
            key={`user-edit-${currentRow.id}`}
            currentRow={currentRow}
            roles={roles}
            open={open === "edit"}
            onOpenChange={closeAndReset}
          />
          <UsersRolesDialog
            key={`user-roles-${currentRow.id}`}
            currentRow={currentRow}
            roles={roles}
            open={open === "roles"}
            onOpenChange={closeAndReset}
          />
          <UsersPasswordDialog
            key={`user-password-${currentRow.id}`}
            currentRow={currentRow}
            open={open === "password"}
            onOpenChange={closeAndReset}
          />
          <UsersDeleteDialog
            key={`user-delete-${currentRow.id}`}
            currentRow={currentRow}
            open={open === "delete"}
            onOpenChange={closeAndReset}
          />
        </>
      )}
    </>
  );
}
