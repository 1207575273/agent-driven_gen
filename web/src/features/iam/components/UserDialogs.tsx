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
import { Switch } from "@/components/ui/switch";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { Role, User, UserCreate, UserUpdate } from "../api";
import { CheckboxGroup } from "./CheckboxGroup";

const PASSWORD_MIN = 6;

function roleOptions(roles: Role[]) {
  return roles.map((role) => ({ value: role.code, label: role.name, hint: role.code }));
}

// ---- 新建 ----
const createSchema = z.object({
  username: z.string().min(1, "请输入用户名").max(64, "最多 64 个字符"),
  display_name: z.string().min(1, "请输入显示名").max(100, "最多 100 个字符"),
  password: z.string().min(PASSWORD_MIN, `至少 ${PASSWORD_MIN} 位`).max(128, "最多 128 位"),
  role_codes: z.array(z.string()),
});
type CreateValues = z.infer<typeof createSchema>;

interface CreateProps {
  open: boolean;
  roles: Role[];
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: UserCreate) => void;
}

export function UserCreateDialog({ open, roles, pending, onOpenChange, onSubmit }: CreateProps) {
  const form = useForm<CreateValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { username: "", display_name: "", password: "", role_codes: [] },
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
          <DialogTitle>新建用户</DialogTitle>
          <DialogDescription>用户名创建后不可修改。</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            data-testid="user-create-form"
            onSubmit={form.handleSubmit((values) => onSubmit(values))}
            className="flex flex-col gap-4"
          >
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>用户名</FormLabel>
                  <FormControl>
                    <Input autoComplete="off" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="display_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>显示名</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>初始密码</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="role_codes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>角色</FormLabel>
                  <CheckboxGroup
                    name="role_codes"
                    options={roleOptions(roles)}
                    value={field.value}
                    onChange={field.onChange}
                  />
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

// ---- 编辑(显示名 / 启用 / 重置密码) ----
const editSchema = z.object({
  display_name: z.string().min(1, "请输入显示名").max(100, "最多 100 个字符"),
  is_active: z.boolean(),
  password: z
    .string()
    .max(128, "最多 128 位")
    .refine((v) => v === "" || v.length >= PASSWORD_MIN, `至少 ${PASSWORD_MIN} 位`),
});
type EditValues = z.infer<typeof editSchema>;

interface EditProps {
  user: User | null;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (id: number, values: UserUpdate) => void;
}

export function UserEditDialog({ user, pending, onOpenChange, onSubmit }: EditProps) {
  const form = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: { display_name: "", is_active: true, password: "" },
  });
  useEffect(() => {
    if (user) {
      form.reset({ display_name: user.display_name, is_active: user.is_active, password: "" });
    }
  }, [user, form]);

  const submit = (values: EditValues) => {
    if (!user) {
      return;
    }
    // 密码留空表示不重置
    onSubmit(user.id, {
      display_name: values.display_name,
      is_active: values.is_active,
      password: values.password === "" ? null : values.password,
    });
  };

  return (
    <Dialog open={user !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>编辑用户</DialogTitle>
          <DialogDescription>{user?.username}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="display_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>显示名</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-md border px-3 py-2">
                  <FormLabel className="font-normal">启用</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>重置密码(留空不改)</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="new-password" {...field} />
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
                保存
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// ---- 分配角色 ----
interface RolesProps {
  user: User | null;
  roles: Role[];
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (id: number, roleCodes: string[]) => void;
}

export function UserRolesDialog({ user, roles, pending, onOpenChange, onSubmit }: RolesProps) {
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => {
    setSelected(user ? user.roles.map((r) => r.code) : []);
  }, [user]);

  return (
    <Dialog open={user !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>分配角色</DialogTitle>
          <DialogDescription>{user?.username}</DialogDescription>
        </DialogHeader>
        <CheckboxGroup
          name="user-roles"
          options={roleOptions(roles)}
          value={selected}
          onChange={setSelected}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            type="button"
            disabled={pending || !user}
            onClick={() => user && onSubmit(user.id, selected)}
          >
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
