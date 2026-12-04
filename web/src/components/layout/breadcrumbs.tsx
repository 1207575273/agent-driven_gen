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
// 父路径只在命令入口和当前页名都能完整显示时展开。
const WIDE_CRUMB = "hidden shrink-0 whitespace-nowrap @3xl/content:inline-flex";

export function Breadcrumbs() {
  const { pathname } = useLocation();
  const link = flattenLinks(navGroups).find((item) =>
    item.url === "/"
      ? pathname === "/"
      : pathname === item.url || pathname.startsWith(`${item.url}/`),
  );
  const parents =
    link && link.url !== "/" ? [link.group, ...(link.parent ? [link.parent] : [])] : [];

  return (
    <Breadcrumb aria-label="页面路径" className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {parents.length > 0 && (
          <>
            <BreadcrumbItem className={WIDE_CRUMB}>
              <BreadcrumbLink asChild>
                <Link to="/">{HOME_LABEL}</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            {parents.map((parent) => (
              <Fragment key={parent}>
                <BreadcrumbSeparator className={WIDE_CRUMB} />
                <BreadcrumbItem className={WIDE_CRUMB}>{parent}</BreadcrumbItem>
              </Fragment>
            ))}
            <BreadcrumbSeparator className={WIDE_CRUMB} />
          </>
        )}
        <BreadcrumbItem className="min-w-0">
          <BreadcrumbPage className="truncate font-medium">
            {link?.title ?? HOME_LABEL}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
