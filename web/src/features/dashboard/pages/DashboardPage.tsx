import { Main, PageHeader } from "@/components/layout/main";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useMe, usePermission } from "@/features/iam/auth/hooks";
import { PERM } from "@/features/iam/auth/permissions";
import { usePermissionsQuery, useRolesQuery, useUsersQuery } from "@/features/iam/hooks";
import { KeyRound, ShieldCheck, UserRoundCheck, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { RecentUsers } from "../components/recent-users";
import { RolePermissionsChart } from "../components/role-permissions-chart";
import { StatCard } from "../components/stat-card";

// 统计卡只要 total, 用 limit=1 省流量; 图表 / 最近用户按需取前几条。
const COUNT_ONLY = { limit: 1, offset: 0 } as const;
const RECENT_LIMIT = 5;
const CHART_LIMIT = 100;

// 工作台: 一眼看清用户 / 角色 / 权限的规模, 以及最近新增的账号。没有读取权限的卡片显示为 0 并提示。
export function DashboardPage() {
  const { data: me } = useMe();
  const canReadUsers = usePermission(PERM.userRead);
  const canReadRoles = usePermission(PERM.roleRead);
  const userTotal = useUsersQuery(COUNT_ONLY, canReadUsers);
  const activeTotal = useUsersQuery({ ...COUNT_ONLY, is_active: true }, canReadUsers);
  const recentUsers = useUsersQuery(
    { limit: RECENT_LIMIT, offset: 0, sort: "created_at", order: "desc" },
    canReadUsers,
  );
  const roles = useRolesQuery(
    { limit: CHART_LIMIT, offset: 0, sort: "id", order: "asc" },
    canReadRoles,
  );
  const permissions = usePermissionsQuery(canReadRoles);

  const roleList = roles.data?.items ?? [];
  const permissionCount = permissions.data?.length ?? 0;

  return (
    <Main>
      <PageHeader
        title="工作台"
        description={me ? `欢迎, ${me.display_name}` : undefined}
        actions={
          canReadUsers && (
            <Button asChild>
              <Link to="/users">管理用户</Link>
            </Button>
          )
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="用户总数"
          value={userTotal.data?.total ?? 0}
          hint={canReadUsers ? "全部账号" : "需要 user:read 权限"}
          icon={Users}
          isLoading={canReadUsers && userTotal.isPending}
        />
        <StatCard
          title="启用用户"
          value={activeTotal.data?.total ?? 0}
          hint={canReadUsers ? "可登录的账号" : "需要 user:read 权限"}
          icon={UserRoundCheck}
          isLoading={canReadUsers && activeTotal.isPending}
        />
        <StatCard
          title="角色"
          value={roles.data?.total ?? 0}
          hint={canReadRoles ? "含系统角色" : "需要 role:read 权限"}
          icon={ShieldCheck}
          isLoading={canReadRoles && roles.isPending}
        />
        <StatCard
          title="权限码"
          value={permissionCount}
          hint={canReadRoles ? "各模块在代码里声明" : "需要 role:read 权限"}
          icon={KeyRound}
          isLoading={canReadRoles && permissions.isPending}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>各角色权限数</CardTitle>
            <CardDescription>绑定了通配 * 的角色按权限码总数计。</CardDescription>
          </CardHeader>
          <CardContent className="ps-2">
            {canReadRoles ? (
              <RolePermissionsChart roles={roleList} totalPermissions={permissionCount} />
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">需要 role:read 权限</p>
            )}
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>最近创建的用户</CardTitle>
            <CardDescription>按创建时间倒序。</CardDescription>
          </CardHeader>
          <CardContent>
            {canReadUsers ? (
              <RecentUsers users={recentUsers.data?.items ?? []} />
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">需要 user:read 权限</p>
            )}
          </CardContent>
        </Card>
      </div>
    </Main>
  );
}
