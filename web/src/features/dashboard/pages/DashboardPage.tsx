import { EmptyState } from "@/components/empty-state";
import { Main } from "@/components/layout/main";
import { RequestError } from "@/components/request-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermission } from "@/features/iam/auth/hooks";
import { ALL_PERMISSIONS, PERM } from "@/features/iam/auth/permissions";
import { usePermissionsQuery, useRolesQuery, useUsersQuery } from "@/features/iam/hooks";
import { cn } from "@/lib/utils";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { RecentUsers } from "../components/recent-users";
import { RolePermissionsSummary } from "../components/role-permissions-summary";
import { type Figure, WorkspaceOverview } from "../components/workspace-overview";

const OVERVIEW_LIMIT = 5;
const COUNT_ONLY = { limit: 1, offset: 0 } as const;

function DashboardSection({
  title,
  link,
  children,
}: { title: string; link: { to: string; label: string }; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className="@container/summary min-w-0 overflow-hidden rounded-lg border bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-3.5 sm:px-5">
        <h2 className="text-base font-semibold tracking-tight @lg/content:text-lg">{title}</h2>
        <Button asChild variant="link" size="sm" className="h-8 justify-start px-0 has-[>svg]:px-0">
          <Link to={link.to}>
            {link.label}
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
      {children}
    </section>
  );
}

function OverviewLoading() {
  return (
    <div aria-busy="true" className="grid gap-4 px-4 py-5 sm:px-5">
      <output className="sr-only">加载中</output>
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-5 w-1/2" />
    </div>
  );
}

export function DashboardPage() {
  const canReadUsers = usePermission(PERM.userRead);
  const canReadRoles = usePermission(PERM.roleRead);
  const activeUsers = useUsersQuery({ ...COUNT_ONLY, is_active: true }, canReadUsers);
  const recentUsers = useUsersQuery(
    { limit: OVERVIEW_LIMIT, offset: 0, sort: "created_at", order: "desc" },
    canReadUsers,
  );
  const roles = useRolesQuery(
    { limit: OVERVIEW_LIMIT, offset: 0, sort: "id", order: "asc" },
    canReadRoles,
  );
  const permissions = usePermissionsQuery(canReadRoles);
  const permissionCount = permissions.data?.filter(({ code }) => code !== ALL_PERMISSIONS).length;

  const accounts: Figure[] = canReadUsers
    ? [
        {
          label: "用户总数",
          value: recentUsers.data?.total,
          pending: recentUsers.isPending,
          to: "/users",
        },
        {
          label: "启用用户",
          value: activeUsers.data?.total,
          pending: activeUsers.isPending,
          to: "/users?is_active=true",
          onRetry:
            activeUsers.isError && !activeUsers.isFetching
              ? () => void activeUsers.refetch()
              : undefined,
        },
      ]
    : [];
  const access: Figure[] = canReadRoles
    ? [
        { label: "角色", value: roles.data?.total, pending: roles.isPending, to: "/roles" },
        {
          label: "权限码",
          value: permissionCount,
          pending: permissions.isPending,
          onRetry:
            permissions.isError && !permissions.isFetching
              ? () => void permissions.refetch()
              : undefined,
        },
      ]
    : [];

  return (
    <Main className="space-y-5 @lg/content:space-y-6">
      <WorkspaceOverview accounts={accounts} access={access} />
      {!canReadUsers && !canReadRoles ? (
        <EmptyState
          title="当前账号暂无管理权限"
          description="可在设置中查看账号资料和已分配的角色。"
          className="rounded-lg border bg-card px-4"
          action={
            <Button asChild variant="outline">
              <Link to="/settings">查看个人资料</Link>
            </Button>
          }
        />
      ) : (
        <div
          className={cn(
            "grid min-w-0 items-start gap-5 @lg/content:gap-6",
            canReadUsers &&
              canReadRoles &&
              "@3xl/content:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]",
          )}
        >
          {canReadUsers && (
            <DashboardSection title="最近创建的用户" link={{ to: "/users", label: "查看用户" }}>
              {recentUsers.isError && (
                <RequestError
                  title="最近创建的用户加载失败"
                  onRetry={() => void recentUsers.refetch()}
                />
              )}
              {recentUsers.isPending && <OverviewLoading />}
              {recentUsers.data && <RecentUsers users={recentUsers.data.items} />}
            </DashboardSection>
          )}
          {canReadRoles && (
            <DashboardSection title="角色权限概况" link={{ to: "/roles", label: "查看角色" }}>
              {roles.isError && (
                <RequestError title="角色加载失败" onRetry={() => void roles.refetch()} />
              )}
              {roles.isPending && <OverviewLoading />}
              {roles.data && (
                <RolePermissionsSummary
                  roles={roles.data.items}
                  permissionCount={permissionCount}
                />
              )}
            </DashboardSection>
          )}
        </div>
      )}
    </Main>
  );
}
