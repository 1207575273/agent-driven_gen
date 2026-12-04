import { EmptyState } from "@/components/empty-state";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { User } from "@/features/iam/api";
import { initials } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";

const VISIBLE_ROLES = 2;

// 排序、条数由服务端决定，列表只呈现账号和创建时间。
export function RecentUsers({ users }: { users: User[] }) {
  if (users.length === 0) {
    return <EmptyState title="还没有用户" className="py-8" />;
  }
  return (
    <ul className="divide-y">
      {users.map((user) => (
        <li key={user.id} className="flex items-start gap-3 px-4 py-3 sm:items-center sm:px-5">
          <Avatar className="size-9">
            <AvatarFallback>{initials(user.display_name)}</AvatarFallback>
          </Avatar>
          <div className="grid min-w-0 flex-1 gap-y-1 @sm/summary:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @sm/summary:items-center @sm/summary:gap-4">
            <div className="min-w-0">
              <p className="break-words text-sm font-medium">{user.display_name}</p>
              <p className="break-words text-xs text-muted-foreground">@{user.username}</p>
            </div>
            <p className="break-words text-xs leading-5 text-muted-foreground @xl/content:text-sm">
              {user.roles.length > 0
                ? user.roles
                    .slice(0, VISIBLE_ROLES)
                    .map((role) => role.name)
                    .join(" / ")
                : "未分配角色"}
              {user.roles.length > VISIBLE_ROLES && ` 等 ${user.roles.length} 个角色`}
            </p>
          </div>
          <time
            dateTime={user.created_at}
            className="shrink-0 text-xs leading-5 text-muted-foreground"
          >
            {formatDistanceToNow(new Date(user.created_at), { addSuffix: true, locale: zhCN })}
          </time>
        </li>
      ))}
    </ul>
  );
}
