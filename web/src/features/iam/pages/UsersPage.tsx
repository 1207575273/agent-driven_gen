import { Main, PageHeader } from "@/components/layout/main";
import { Button } from "@/components/ui/button";
import { ForbiddenError } from "@/features/errors";
import { UserPlus } from "lucide-react";
import { usePermission } from "../auth/hooks";
import { PERM } from "../auth/permissions";
import { UsersDialogs } from "../components/users-dialogs";
import { UsersProvider, useUsers } from "../components/users-provider";
import { UsersTable } from "../components/users-table";
import { useRoleOptionsQuery } from "../hooks";

function UsersPrimaryButtons() {
  const { setOpen } = useUsers();
  return (
    <Button onClick={() => setOpen("add")}>
      <UserPlus className="size-4" />
      新建用户
    </Button>
  );
}

function UsersContent() {
  const canWrite = usePermission(PERM.userWrite);
  // 角色只作为筛选项 / 分配用的选项; 用户列表本身由 UsersTable 按 URL 状态向服务端分页取
  const roles = useRoleOptionsQuery();
  const roleList = roles.data?.items ?? [];

  return (
    <Main>
      <PageHeader
        title="用户"
        description="管理可登录的账号及其角色。"
        actions={canWrite && <UsersPrimaryButtons />}
      />
      <UsersTable roleOptions={roleList} canWrite={canWrite} />
      {canWrite && <UsersDialogs roles={roleList} />}
    </Main>
  );
}

// 用户管理: 没有 user:read 直接给 403 页, 不发请求。
export function UsersPage() {
  const canRead = usePermission(PERM.userRead);
  if (!canRead) {
    return <ForbiddenError />;
  }
  return (
    <UsersProvider>
      <UsersContent />
    </UsersProvider>
  );
}
