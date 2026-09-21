import { ConfirmDialog } from "@/components/confirm-dialog";
import { useLogout } from "@/features/iam/auth/hooks";
import { useNavigate } from "react-router-dom";

// 退出确认: 清令牌后回登录页。
export function SignOutDialog({
  open,
  onOpenChange,
}: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="退出登录"
      desc="确定要退出当前账号吗? 需要重新登录才能继续使用。"
      confirmText="退出"
      destructive
      handleConfirm={() => {
        onOpenChange(false);
        logout();
        navigate("/login", { replace: true });
      }}
    />
  );
}
