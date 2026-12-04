import { Main, PageHeader } from "@/components/layout/main";
import { Button } from "@/components/ui/button";
import { ForbiddenError } from "@/features/errors";
import { UserPlus } from "lucide-react";
import { usePermission } from "../auth/hooks";
import { PERM } from "../auth/permissions";
import type { RoleCatalog } from "../components/role-options";
import { UsersDialogs } from "../components/users-dialogs";
import { UsersProvider, useUsers } from "../components/users-provider";
import { UsersTable } from "../components/users-table";
import { useRoleOptionsQuery } from "../hooks";

function UsersPrimaryButtons() {
  const { setOpen } = useUsers();
  return (
    <Button size="lg" className="h-11" onClick={() => setOpen("add")}>
      <UserPlus aria-hidden="true" />
      新建用户
    </Button>
  );
}

function useUserRoleCatalog(): RoleCatalog {
  const canRead = usePermission(PERM.roleRead);
  const catalog = useRoleOptionsQuery(canRead);
  if (!canRead) {
    return { status: "forbidden" };
  }
  if (catalog.isError && !catalog.isFetching) {
    return { status: "error", onRetry: () => void catalog.refetch() };
  }
  if (catalog.isSuccess) {
    return { status: "ready", roles: catalog.data.items };
  }
  return { status: "loading" };
}

function UsersContent() {
  const canWrite = usePermission(PERM.userWrite);
  const roleCatalog = useUserRoleCatalog();
  const roleList = roleCatalog.status === "ready" ? roleCatalog.roles : [];

  return (
    <Main>
      <PageHeader
        title="用户"
        description="管理可登录的账号及其角色。"
        actions={canWrite && <UsersPrimaryButtons />}
      />
      <UsersTable roleOptions={roleList} canWrite={canWrite} />
      {canWrite && <UsersDialogs roleCatalog={roleCatalog} />}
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
