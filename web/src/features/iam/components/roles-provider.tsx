import { type ReactNode, createContext, useContext, useState } from "react";
import type { Role } from "../api";

export type RolesDialogType = "add" | "edit" | "permissions" | "delete";

interface RolesContextValue {
  open: RolesDialogType | null;
  setOpen: (dialog: RolesDialogType | null) => void;
  currentRow: Role | null;
  setCurrentRow: (row: Role | null) => void;
}

const RolesContext = createContext<RolesContextValue | null>(null);

export function RolesProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<RolesDialogType | null>(null);
  const [currentRow, setCurrentRow] = useState<Role | null>(null);
  return (
    <RolesContext.Provider value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </RolesContext.Provider>
  );
}

export function useRoles(): RolesContextValue {
  const context = useContext(RolesContext);
  if (!context) {
    throw new Error("useRoles 必须在 RolesProvider 内使用");
  }
  return context;
}
