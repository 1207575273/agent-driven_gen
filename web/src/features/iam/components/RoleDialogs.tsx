import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { Permission, Role, RoleCreate } from "../api";
import { CheckboxGroup } from "./CheckboxGroup";

// ---- 新建 ----
const createSchema = z.object({
  code: z
    .string()
    .min(1, "请输入编码")
    .max(64, "最多 64 个字符")
    .regex(/^[a-z][a-z0-9_]*$/, "小写字母开头, 只含小写字母 / 数字 / 下划线"),
  name: z.string().min(1, "请输入名称").max(100, "最多 100 个字符"),
  description: z.string().max(500, "最多 500 个字符"),
});
type CreateValues = z.infer<typeof createSchema>;

interface CreateProps {
  open: boolean;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: RoleCreate) => void;
}

export function RoleCreateDialog({ open, pending, onOpenChange, onSubmit }: CreateProps) {
  const form = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { code: "", name: "", description: "" },
  });
  useEffect(() => {
    if (!open) {
      form.reset();
    }
  }, [open, form]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>新建角色</DialogTitle>
          <DialogDescription>编码创建后不可修改, 权限在创建后绑定。</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            data-testid="role-create-form"
            onSubmit={form.handleSubmit((values) =>
              onSubmit({
                code: values.code,
                name: values.name,
                description: values.description === "" ? null : values.description,
                permission_codes: [],
              }),
            )}
            className="flex flex-col gap-4"
          >
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>编码</FormLabel>
                  <FormControl>
                    <Input placeholder="例如 auditor" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>名称</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>说明</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                取消
              </Button>
              <Button type="submit" disabled={pending}>
                创建
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// ---- 绑定权限 ----
interface PermissionsProps {
  role: Role | null;
  catalog: Permission[];
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (id: number, permissionCodes: string[]) => void;
}

export function RolePermissionsDialog({
  role,
  catalog,
  pending,
  onOpenChange,
  onSubmit,
}: PermissionsProps) {
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => {
    setSelected(role ? role.permission_codes : []);
  }, [role]);

  // 按模块分组展示, 顺序按目录返回顺序
  const groups = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const item of catalog) {
      const list = map.get(item.module) ?? [];
      list.push(item);
      map.set(item.module, list);
    }
    return [...map.entries()];
  }, [catalog]);

  return (
    <Dialog open={role !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>绑定权限</DialogTitle>
          <DialogDescription>
            {role?.name} ({role?.code})
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          {groups.map(([module, items]) => (
            <div key={module} className="flex flex-col gap-2">
              <span className="text-sm font-medium">{module}</span>
              <CheckboxGroup
                name={`perm-${module}`}
                options={items.map((p) => ({ value: p.code, label: p.code, hint: p.description }))}
                value={selected}
                onChange={(next) => {
                  // 只替换本组内的选择, 保留其他组已选的码
                  const codesInGroup = new Set(items.map((p) => p.code));
                  const others = selected.filter((c) => !codesInGroup.has(c));
                  setSelected([...others, ...next]);
                }}
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            type="button"
            disabled={pending || !role}
            onClick={() => role && onSubmit(role.id, selected)}
          >
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
