import { EmptyState } from "@/components/empty-state";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { User } from "@/features/iam/api";
import { initials } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import { Users } from "lucide-react";

// 最近创建的用户: 排序与截断由服务端完成(sort=created_at&order=desc&limit=5), 这里只负责展示。
export function RecentUsers({ users }: { users: User[] }) {
  const recent = users;
  if (recent.length === 0) {
    return <EmptyState icon={Users} title="还没有用户" className="py-8" />;
  }
  return (
    <ul className="space-y-5">
      {recent.map((user) => (
        <li key={user.id} className="flex items-center gap-4">
          <Avatar className="size-9">
            <AvatarFallback>{initials(user.display_name)}</AvatarFallback>
          </Avatar>
          <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-sm leading-none font-medium">{user.display_name}</p>
              <p className="text-xs text-muted-foreground">@{user.username}</p>
            </div>
            <div className="flex items-center gap-2">
              {user.roles.slice(0, 2).map((role) => (
                <Badge key={role.code} variant="secondary" className="font-normal">
                  {role.name}
                </Badge>
              ))}
              <span className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(user.created_at), { addSuffix: true, locale: zhCN })}
              </span>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
