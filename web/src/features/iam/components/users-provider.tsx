import { type ReactNode, createContext, useContext, useState } from "react";
import type { User } from "../api";

export type UsersDialogType = "add" | "edit" | "roles" | "password" | "delete";

interface UsersContextValue {
  open: UsersDialogType | null;
  setOpen: (dialog: UsersDialogType | null) => void;
  currentRow: User | null;
  setCurrentRow: (row: User | null) => void;
}

const UsersContext = createContext<UsersContextValue | null>(null);

// 用户页的弹窗状态集中在这里: 表格行操作只负责"打开哪个弹窗 + 当前行", 弹窗组件自己拿状态渲染。
export function UsersProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<UsersDialogType | null>(null);
  const [currentRow, setCurrentRow] = useState<User | null>(null);
  return (
    <UsersContext.Provider value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </UsersContext.Provider>
  );
}

export function useUsers(): UsersContextValue {
  const context = useContext(UsersContext);
  if (!context) {
    throw new Error("useUsers 必须在 UsersProvider 内使用");
  }
  return context;
}
