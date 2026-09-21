import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useMe, usePermission } from "@/features/iam/auth/hooks";
import { PERM } from "@/features/iam/auth/permissions";
import { Link } from "react-router-dom";

// 首页只做一件事: 让当前登录人看清自己是谁、有什么角色和权限, 再进管理页。
export function HomePage() {
  const { data: me } = useMe();
  const canReadUsers = usePermission(PERM.userRead);
  const canReadRoles = usePermission(PERM.roleRead);

  if (!me) {
    return null;
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">{me.display_name}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{me.username}</p>

      <dl className="mt-6 grid grid-cols-[6rem_1fr] gap-x-4 gap-y-3 text-sm">
        <dt className="text-muted-foreground">角色</dt>
        <dd className="flex flex-wrap gap-1">
          {me.roles.length === 0 ? (
            <span className="text-muted-foreground">-</span>
          ) : (
            me.roles.map((role) => (
              <Badge key={role.id} variant="secondary">
                {role.name}
              </Badge>
            ))
          )}
        </dd>
        <dt className="text-muted-foreground">权限码</dt>
        <dd className="flex flex-wrap gap-1">
          {me.permission_codes.length === 0 ? (
            <span className="text-muted-foreground">-</span>
          ) : (
            me.permission_codes.map((code) => (
              <Badge key={code} variant="outline">
                {code}
              </Badge>
            ))
          )}
        </dd>
      </dl>

      {canReadUsers || canReadRoles ? (
        <div className="mt-8 flex gap-2">
          {canReadUsers ? (
            <Link to="/users" className={buttonVariants({ variant: "outline" })}>
              用户管理
            </Link>
          ) : null}
          {canReadRoles ? (
            <Link to="/roles" className={buttonVariants({ variant: "outline" })}>
              角色管理
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
