import { RolesActionDialog } from "./roles-action-dialog";
import { RolesDeleteDialog } from "./roles-delete-dialog";
import { RolesPermissionsSheet } from "./roles-permissions-sheet";
import { useRoles } from "./roles-provider";

export function RolesDialogs() {
  const { open, setOpen, currentRow, setCurrentRow } = useRoles();
  const closeAndReset = () => {
    setOpen(null);
    setTimeout(() => setCurrentRow(null), 300);
  };
  return (
    <>
      <RolesActionDialog key="role-add" open={open === "add"} onOpenChange={() => setOpen(null)} />
      {currentRow && (
        <>
          <RolesActionDialog
            key={`role-edit-${currentRow.id}`}
            currentRow={currentRow}
            open={open === "edit"}
            onOpenChange={closeAndReset}
          />
          <RolesPermissionsSheet
            key={`role-permissions-${currentRow.id}`}
            currentRow={currentRow}
            open={open === "permissions"}
            onOpenChange={closeAndReset}
          />
          <RolesDeleteDialog
            key={`role-delete-${currentRow.id}`}
            currentRow={currentRow}
            open={open === "delete"}
            onOpenChange={closeAndReset}
          />
        </>
      )}
    </>
  );
}
