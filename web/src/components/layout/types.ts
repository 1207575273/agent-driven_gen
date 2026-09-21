import type { LucideIcon } from "lucide-react";

// 导航项: 有 url 的是链接, 有 items 的是可折叠分组; permission 为空表示登录即可见。
export interface NavLink {
  title: string;
  url: string;
  icon?: LucideIcon;
  permission?: string;
}

export interface NavCollapsible {
  title: string;
  icon?: LucideIcon;
  items: NavLink[];
  permission?: string;
}

export type NavItem = NavLink | NavCollapsible;

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export function isNavLink(item: NavItem): item is NavLink {
  return "url" in item;
}
