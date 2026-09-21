import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Fragment } from "react";
import { Link, useLocation } from "react-router-dom";
import { flattenLinks, navGroups } from "./sidebar-data";

const HOME_LABEL = "工作台";

// 面包屑由导航数据推导: 分组名 / 页面名; 未登记的路径只显示首页。
export function Breadcrumbs() {
  const { pathname } = useLocation();
  const link = flattenLinks(navGroups).find((item) =>
    item.url === "/"
      ? pathname === "/"
      : pathname === item.url || pathname.startsWith(`${item.url}/`),
  );
  const crumbs =
    link && link.url !== "/" ? [link.group, ...(link.parent ? [link.parent] : []), link.title] : [];

  return (
    <Breadcrumb className="hidden sm:block">
      <BreadcrumbList>
        <BreadcrumbItem>
          {crumbs.length === 0 ? (
            <BreadcrumbPage>{HOME_LABEL}</BreadcrumbPage>
          ) : (
            <BreadcrumbLink asChild>
              <Link to="/">{HOME_LABEL}</Link>
            </BreadcrumbLink>
          )}
        </BreadcrumbItem>
        {crumbs.map((crumb, index) => (
          <Fragment key={crumb}>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {index === crumbs.length - 1 ? (
                <BreadcrumbPage>{crumb}</BreadcrumbPage>
              ) : (
                <span className="text-muted-foreground">{crumb}</span>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
