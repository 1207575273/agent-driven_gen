import { PERM } from "@/features/iam/auth/permissions";
import { hasPermission } from "@/features/iam/auth/permissions";
import { KeyRound, LayoutDashboard, Settings, Users } from "lucide-react";
import { type NavGroup, type NavItem, type NavLink, isNavLink } from "./types";

// 侧边栏与命令面板共用的导航数据源。新增 feature 在这里加一行, 带上后端 domain/permissions.py 的权限码。
export const navGroups: NavGroup[] = [
  {
    title: "总览",
    items: [{ title: "工作台", url: "/", icon: LayoutDashboard }],
  },
  {
    title: "访问控制",
    items: [
      { title: "用户", url: "/users", icon: Users, permission: PERM.userRead },
      { title: "角色与权限", url: "/roles", icon: KeyRound, permission: PERM.roleRead },
    ],
  },
  {
    title: "其他",
    items: [{ title: "设置", url: "/settings", icon: Settings }],
  },
];

// 按当前用户权限码过滤导航; 分组里一项都不剩就整组不显示。
export function filterNavGroups(
  groups: NavGroup[],
  codes: readonly string[] | undefined,
): NavGroup[] {
  const allowed = (item: NavItem) => !item.permission || hasPermission(codes, item.permission);
  return groups
    .map((group) => ({
      title: group.title,
      items: group.items
        .filter(allowed)
        .map((item) => (isNavLink(item) ? item : { ...item, items: item.items.filter(allowed) }))
        .filter((item) => isNavLink(item) || item.items.length > 0),
    }))
    .filter((group) => group.items.length > 0);
}

// 所有链接拍平, 面包屑与命令面板都用得到。
export function flattenLinks(groups: NavGroup[]): (NavLink & { group: string; parent?: string })[] {
  return groups.flatMap((group) =>
    group.items.flatMap((item) =>
      isNavLink(item)
        ? [{ ...item, group: group.title }]
        : item.items.map((sub) => ({ ...sub, group: group.title, parent: item.title })),
    ),
  );
}
