import { RequestError } from "@/components/request-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useMemo, useState } from "react";
import type { Permission, Role } from "../api";
import { ALL_PERMISSIONS } from "../auth/permissions";
import { usePermissionsQuery, useRoleMutations } from "../hooks";

interface RolesPermissionsSheetProps {
  currentRow: Role;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// 绑定权限: 目录按模块分组, 每组可全选; "*" 通配单独一组, 勾上即代表全部权限。
export function RolesPermissionsSheet({
  currentRow,
  open,
  onOpenChange,
}: RolesPermissionsSheetProps) {
  const permissions = usePermissionsQuery(open);
  const { setPermissions } = useRoleMutations();
  const [selected, setSelected] = useState<Set<string>>(() => new Set(currentRow.permission_codes));

  const groups = useMemo(() => groupByModule(permissions.data ?? []), [permissions.data]);
  const wildcard = permissions.data?.find((item) => item.code === ALL_PERMISSIONS);
  const hasWildcard = selected.has(ALL_PERMISSIONS);

  const toggle = (code: string, checked: boolean) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (checked) {
        next.add(code);
      } else {
        next.delete(code);
      }
      return next;
    });

  const toggleGroup = (codes: string[], checked: boolean) =>
    setSelected((previous) => {
      const next = new Set(previous);
      for (const code of codes) {
        if (checked) {
          next.add(code);
        } else {
          next.delete(code);
        }
      }
      return next;
    });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="shrink-0 border-b pe-12 text-start">
          <SheetTitle className="flex items-center gap-2">
            绑定权限
            <Badge variant="secondary" className="font-mono font-normal">
              {currentRow.code}
            </Badge>
          </SheetTitle>
          <SheetDescription>勾选后保存, 持有该角色的用户下一次请求即生效。</SheetDescription>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1 px-4 py-3">
          {permissions.isError && (
            <RequestError
              title="权限目录加载失败"
              onRetry={() => void permissions.refetch()}
              className="rounded-md border bg-card"
            />
          )}
          {permissions.isPending && (
            <div className="space-y-3 py-2">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-5 w-1/3" />
            </div>
          )}
          {permissions.isSuccess && (
            <div className="space-y-6 py-2">
              {wildcard && (
                <section className="rounded-md border p-3">
                  <div className="flex items-start gap-2 text-sm">
                    <Checkbox
                      id="perm-wildcard"
                      checked={hasWildcard}
                      onCheckedChange={(value) => toggle(ALL_PERMISSIONS, !!value)}
                      className="mt-0.5"
                    />
                    <Label htmlFor="perm-wildcard" className="grid gap-0.5 font-normal">
                      <span className="font-medium">全部权限</span>
                      <span className="text-xs text-muted-foreground">
                        {wildcard.description}, 勾选后其他权限码不再需要单独绑定
                      </span>
                    </Label>
                  </div>
                </section>
              )}
              {groups.map((group) => {
                const codes = group.items.map((item) => item.code);
                const checkedCount = codes.filter((code) => selected.has(code)).length;
                const allChecked = checkedCount === codes.length;
                return (
                  <section key={group.module} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <Checkbox
                          id={`perm-group-${group.module}`}
                          checked={allChecked ? true : checkedCount > 0 ? "indeterminate" : false}
                          onCheckedChange={(value) => toggleGroup(codes, !!value)}
                          aria-label={`全选 ${group.module}`}
                        />
                        <Label htmlFor={`perm-group-${group.module}`}>{group.module}</Label>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {checkedCount} / {codes.length}
                      </span>
                    </div>
                    <Separator />
                    <div className="grid gap-2 ps-6">
                      {group.items.map((item) => (
                        <div key={item.code} className="flex items-start gap-2 text-sm">
                          <Checkbox
                            id={`perm-${item.code}`}
                            checked={selected.has(item.code)}
                            onCheckedChange={(value) => toggle(item.code, !!value)}
                            className="mt-0.5"
                          />
                          <Label htmlFor={`perm-${item.code}`} className="grid gap-0.5 font-normal">
                            <span className="font-mono text-xs">{item.code}</span>
                            <span className="text-xs text-muted-foreground">
                              {item.description}
                            </span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </ScrollArea>

        <SheetFooter className="flex-row justify-end gap-2 border-t">
          <span className="me-auto self-center text-xs text-muted-foreground">
            已选 {selected.size} 项
          </span>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            type="button"
            disabled={setPermissions.isPending || !permissions.isSuccess}
            onClick={() =>
              setPermissions.mutate(
                { id: currentRow.id, permissionCodes: Array.from(selected) },
                { onSuccess: () => onOpenChange(false) },
              )
            }
          >
            保存
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function groupByModule(items: Permission[]): { module: string; items: Permission[] }[] {
  const map = new Map<string, Permission[]>();
  for (const item of items) {
    if (item.code === ALL_PERMISSIONS) {
      continue;
    }
    const list = map.get(item.module) ?? [];
    list.push(item);
    map.set(item.module, list);
  }
  return Array.from(map, ([module, list]) => ({ module, items: list }));
}
