import { filterNavGroups, navGroups } from "@/components/layout/sidebar-data";
import { isNavLink } from "@/components/layout/types";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useSearch } from "@/context/search-provider";
import { useLogout, useMe } from "@/features/iam/auth/hooks";
import { ArrowRight, ChevronRight, Laptop, LogOut, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

// 命令面板(Ctrl/Cmd+K): 跳页面、切主题、退出。页面列表与侧边栏同源并同样按权限过滤。
export function CommandMenu() {
  const navigate = useNavigate();
  const { setTheme } = useTheme();
  const { open, setOpen } = useSearch();
  const { data: me } = useMe();
  const logout = useLogout();
  const groups = filterNavGroups(navGroups, me?.permission_codes);

  const run = useCallback(
    (command: () => void) => {
      setOpen(false);
      command();
    },
    [setOpen],
  );

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="命令面板"
      description="输入关键字跳转页面或执行操作"
    >
      <CommandInput placeholder="输入页面名或操作..." />
      <CommandList>
        <CommandEmpty>没有匹配的结果。</CommandEmpty>
        {groups.map((group) => (
          <CommandGroup key={group.title} heading={group.title}>
            {group.items.map((item) =>
              isNavLink(item) ? (
                <CommandItem
                  key={item.url}
                  value={item.title}
                  onSelect={() => run(() => navigate(item.url))}
                >
                  <div className="flex size-4 items-center justify-center">
                    <ArrowRight className="size-2 text-muted-foreground/80" />
                  </div>
                  {item.title}
                </CommandItem>
              ) : (
                item.items.map((sub) => (
                  <CommandItem
                    key={sub.url}
                    value={`${item.title} ${sub.title}`}
                    onSelect={() => run(() => navigate(sub.url))}
                  >
                    <div className="flex size-4 items-center justify-center">
                      <ArrowRight className="size-2 text-muted-foreground/80" />
                    </div>
                    {item.title} <ChevronRight /> {sub.title}
                  </CommandItem>
                ))
              ),
            )}
          </CommandGroup>
        ))}
        <CommandSeparator />
        <CommandGroup heading="主题">
          <CommandItem value="浅色主题" onSelect={() => run(() => setTheme("light"))}>
            <Sun /> 浅色
          </CommandItem>
          <CommandItem value="深色主题" onSelect={() => run(() => setTheme("dark"))}>
            <Moon className="scale-90" /> 深色
          </CommandItem>
          <CommandItem value="跟随系统主题" onSelect={() => run(() => setTheme("system"))}>
            <Laptop /> 跟随系统
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="账号">
          <CommandItem value="退出登录" onSelect={() => run(logout)}>
            <LogOut /> 退出登录
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
