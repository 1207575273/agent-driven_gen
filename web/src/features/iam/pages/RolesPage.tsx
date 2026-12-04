import { Main, PageHeader } from "@/components/layout/main";
import { Button } from "@/components/ui/button";
import { ForbiddenError } from "@/features/errors";
import { Plus } from "lucide-react";
import { usePermission } from "../auth/hooks";
import { PERM } from "../auth/permissions";
import { RolesDialogs } from "../components/roles-dialogs";
import { RolesProvider, useRoles } from "../components/roles-provider";
import { RolesTable } from "../components/roles-table";

function RolesPrimaryButtons() {
  const { setOpen } = useRoles();
  return (
    <Button size="lg" className="h-11" onClick={() => setOpen("add")}>
      <Plus aria-hidden="true" />
      新建角色
    </Button>
  );
}

function RolesContent() {
  const canWrite = usePermission(PERM.roleWrite);
  return (
    <Main>
      <PageHeader
        title="角色与权限"
        description="为账号分配的角色定义可访问的功能。"
        actions={canWrite && <RolesPrimaryButtons />}
      />
      <RolesTable canWrite={canWrite} />
      {canWrite && <RolesDialogs />}
    </Main>
  );
}

export function RolesPage() {
  const canRead = usePermission(PERM.roleRead);
  if (!canRead) {
    return <ForbiddenError />;
  }
  return (
    <RolesProvider>
      <RolesContent />
    </RolesProvider>
  );
}
