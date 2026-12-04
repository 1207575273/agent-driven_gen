import { RequestError } from "@/components/request-error";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useId } from "react";
import type { Role } from "../api";

export type RoleCatalog =
  | { status: "loading" }
  | { status: "forbidden" }
  | { status: "error"; onRetry: () => void }
  | { status: "ready"; roles: Role[] };

interface RoleOptionsProps {
  catalog: RoleCatalog;
  selectedCodes: string[];
  onChange: (codes: string[]) => void;
}

const CATALOG_MESSAGE_CLASS = "rounded-md border px-3 py-2.5 text-sm text-muted-foreground";

export function RoleOptions({ catalog, selectedCodes, onChange }: RoleOptionsProps) {
  const listId = useId();
  const selected = new Set(selectedCodes);

  if (catalog.status === "loading") {
    return <output className={`block ${CATALOG_MESSAGE_CLASS}`}>正在加载角色目录</output>;
  }
  if (catalog.status === "forbidden") {
    return <p className={CATALOG_MESSAGE_CLASS}>当前账号没有查看角色目录的权限。</p>;
  }
  if (catalog.status === "error") {
    return (
      <RequestError
        title="角色目录加载失败"
        onRetry={catalog.onRetry}
        className="justify-between rounded-md border px-3 py-2.5"
      />
    );
  }

  const { roles } = catalog;
  if (roles.length === 0) {
    return <p className="rounded-md border p-3 text-sm text-muted-foreground">暂无可分配的角色</p>;
  }

  return (
    <div className="divide-y rounded-md border">
      {roles.map((role) => {
        const optionId = `${listId}-${role.id}`;
        return (
          <div key={role.id} className="flex items-start gap-3 px-3 py-2.5">
            <Checkbox
              id={optionId}
              className="mt-0.5 shrink-0"
              checked={selected.has(role.code)}
              onCheckedChange={(checked) =>
                onChange(
                  checked === true
                    ? [...selectedCodes, role.code]
                    : selectedCodes.filter((code) => code !== role.code),
                )
              }
            />
            <Label
              htmlFor={optionId}
              className="grid min-w-0 flex-1 cursor-pointer gap-1 leading-5 [overflow-wrap:anywhere]"
            >
              <span>{role.name}</span>
              <span className="font-mono text-xs font-normal text-muted-foreground">
                {role.code}
              </span>
            </Label>
          </div>
        );
      })}
    </div>
  );
}
