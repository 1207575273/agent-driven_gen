import { EmptyState } from "@/components/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Role } from "@/features/iam/api";
import { ALL_PERMISSIONS } from "@/features/iam/auth/permissions";

// 通配符不是单独一项权限。目录未就绪时仍可展示具名权限和通配范围。
export function RolePermissionsSummary({
  roles,
  permissionCount,
}: { roles: Role[]; permissionCount: number | undefined }) {
  if (roles.length === 0) {
    return <EmptyState title="还没有角色" className="py-8" />;
  }
  return (
    <Table aria-label="各角色权限数">
      <TableHeader className="bg-muted/70">
        <TableRow>
          <TableHead className="px-4 sm:px-5">角色</TableHead>
          <TableHead className="w-24 px-4 text-end sm:px-5">权限数</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {roles.map((role) => (
          <TableRow key={role.id}>
            <TableCell className="px-4 py-2.5 whitespace-normal [overflow-wrap:anywhere] sm:px-5">
              <span className="font-medium">{role.name}</span>
              {role.permission_codes.includes(ALL_PERMISSIONS) && (
                <span className="ms-2 text-xs text-muted-foreground">全部权限</span>
              )}
            </TableCell>
            <TableCell className="px-4 text-end tabular-nums sm:px-5">
              {role.permission_codes.includes(ALL_PERMISSIONS)
                ? (permissionCount ?? "未获取")
                : role.permission_codes.length}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
