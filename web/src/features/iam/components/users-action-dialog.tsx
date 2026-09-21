import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { Role, User } from "../api";
import { useUserMutations } from "../hooks";

const PASSWORD_MIN = 6;

const formSchema = z
  .object({
    username: z.string().min(1, "请输入用户名").max(64, "最多 64 个字符"),
    display_name: z.string().min(1, "请输入显示名").max(100, "最多 100 个字符"),
    password: z.string(),
    role_codes: z.array(z.string()),
    is_active: z.boolean(),
    isEdit: z.boolean(),
  })
  .refine((data) => data.isEdit || data.password.length >= PASSWORD_MIN, {
    message: `密码至少 ${PASSWORD_MIN} 位`,
    path: ["password"],
  });
type UserForm = z.infer<typeof formSchema>;

interface UsersActionDialogProps {
  currentRow?: User;
  roles: Role[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// 新建 / 编辑共用一个 Dialog: 新建填用户名 + 初始密码 + 角色; 编辑只改显示名与启用状态(密码与角色各有专门弹窗)。
export function UsersActionDialog({
  currentRow,
  roles,
  open,
  onOpenChange,
}: UsersActionDialogProps) {
  const isEdit = Boolean(currentRow);
  const { create, update } = useUserMutations();
  const form = useForm<UserForm>({
    resolver: zodResolver(formSchema),
    defaultValues: currentRow
      ? {
          username: currentRow.username,
          display_name: currentRow.display_name,
          password: "",
          role_codes: currentRow.roles.map((role) => role.code),
          is_active: currentRow.is_active,
          isEdit: true,
        }
      : {
          username: "",
          display_name: "",
          password: "",
          role_codes: [],
          is_active: true,
          isEdit: false,
        },
  });

  const close = () => {
    form.reset();
    onOpenChange(false);
  };

  const onSubmit = (values: UserForm) => {
    if (currentRow) {
      update.mutate(
        {
          id: currentRow.id,
          body: { display_name: values.display_name, is_active: values.is_active },
        },
        { onSuccess: close },
      );
      return;
    }
    create.mutate(
      {
        username: values.username,
        display_name: values.display_name,
        password: values.password,
        role_codes: values.role_codes,
      },
      { onSuccess: close },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(state) => {
        form.reset();
        onOpenChange(state);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-start">
          <DialogTitle>{isEdit ? "编辑用户" : "新建用户"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "修改显示名或启用状态。" : "填写账号信息并分配初始角色。"}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id="user-form"
            data-testid="user-create-form"
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>用户名</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="登录用, 创建后不可改"
                      autoComplete="off"
                      disabled={isEdit}
                      {...field}
                    />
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
                    <Input placeholder="在界面上展示的名字" autoComplete="off" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {isEdit ? (
              <FormField
                control={form.control}
                name="is_active"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-md border p-3">
                    <div className="space-y-0.5">
                      <FormLabel>启用</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        停用后立即无法登录, 已有会话也会失效。
                      </p>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        aria-label="启用"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            ) : (
              <>
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>初始密码</FormLabel>
                      <FormControl>
                        <PasswordInput
                          placeholder={`至少 ${PASSWORD_MIN} 位`}
                          autoComplete="new-password"
                          {...field}
                        />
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
                      <div className="grid gap-2 rounded-md border p-3">
                        {roles.length === 0 && (
                          <p className="text-sm text-muted-foreground">暂无可分配的角色</p>
                        )}
                        {roles.map((role) => {
                          const checked = field.value.includes(role.code);
                          return (
                            <div key={role.code} className="flex items-center gap-2 text-sm">
                              <Checkbox
                                id={`user-role-${role.code}`}
                                checked={checked}
                                onCheckedChange={(value) =>
                                  field.onChange(
                                    value
                                      ? [...field.value, role.code]
                                      : field.value.filter((code) => code !== role.code),
                                  )
                                }
                              />
                              <Label htmlFor={`user-role-${role.code}`} className="font-normal">
                                {role.name}
                                <span className="font-mono text-xs text-muted-foreground">
                                  {role.code}
                                </span>
                              </Label>
                            </div>
                          );
                        })}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            )}
          </form>
        </Form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>
            取消
          </Button>
          <Button type="submit" form="user-form" disabled={create.isPending || update.isPending}>
            {isEdit ? "保存" : "创建"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
