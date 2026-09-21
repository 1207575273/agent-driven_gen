import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type { Role } from "@/features/iam/api";
import { ALL_PERMISSIONS } from "@/features/iam/auth/permissions";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

const chartConfig = {
  count: { label: "权限数", color: "var(--chart-2)" },
} satisfies ChartConfig;

// 各角色绑定的权限码数量; 通配 * 按目录总数计。
export function RolePermissionsChart({
  roles,
  totalPermissions,
}: { roles: Role[]; totalPermissions: number }) {
  const data = roles.map((role) => ({
    name: role.name,
    count: role.permission_codes.includes(ALL_PERMISSIONS)
      ? totalPermissions
      : role.permission_codes.length,
  }));
  return (
    <ChartContainer config={chartConfig} className="h-64 w-full">
      <BarChart data={data} margin={{ left: -20 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
        <Bar dataKey="count" fill="var(--color-count)" radius={4} />
      </BarChart>
    </ChartContainer>
  );
}
