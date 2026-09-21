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
    <Button onClick={() => setOpen("add")}>
      <Plus className="size-4" />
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
        description="角色绑定权限码, 用户绑定角色。权限码由各模块在代码里声明。"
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
