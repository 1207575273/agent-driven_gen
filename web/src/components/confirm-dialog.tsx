import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  desc: ReactNode;
  children?: ReactNode;
  cancelText?: string;
  confirmText?: ReactNode;
  destructive?: boolean;
  disabled?: boolean;
  isLoading?: boolean;
  className?: string;
  handleConfirm: () => void;
}

// 通用二次确认: 危险操作传 destructive, 需要输入确认时把输入框放进 children 并用 disabled 控制。
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  desc,
  children,
  cancelText = "取消",
  confirmText = "继续",
  destructive,
  disabled = false,
  isLoading = false,
  className,
  handleConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className={cn(className)}>
        <AlertDialogHeader className="text-start">
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>{desc}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>{cancelText}</AlertDialogCancel>
          <Button
            variant={destructive ? "destructive" : "default"}
            onClick={handleConfirm}
            disabled={disabled || isLoading}
          >
            {confirmText}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
