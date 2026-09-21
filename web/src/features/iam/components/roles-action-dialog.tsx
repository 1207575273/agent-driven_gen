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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { Role } from "../api";
import { useRoleMutations } from "../hooks";

const ROLE_CODE_PATTERN = /^[a-z][a-z0-9_]*$/;

const formSchema = z.object({
  code: z
    .string()
    .min(1, "请输入角色码")
    .max(64)
    .regex(ROLE_CODE_PATTERN, "小写字母开头, 只能含小写字母 / 数字 / 下划线"),
  name: z.string().min(1, "请输入名称").max(100),
  description: z.string().max(500, "最多 500 个字符"),
});
type RoleForm = z.infer<typeof formSchema>;

// 新建 / 编辑角色: 角色码创建后不可改; 权限在单独的 Sheet 里绑定。
export function RolesActionDialog({
  currentRow,
  open,
  onOpenChange,
}: {
  currentRow?: Role;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const isEdit = Boolean(currentRow);
  const { create, update } = useRoleMutations();
  const form = useForm<RoleForm>({
    resolver: zodResolver(formSchema),
    defaultValues: currentRow
      ? { code: currentRow.code, name: currentRow.name, description: currentRow.description ?? "" }
      : { code: "", name: "", description: "" },
  });

  const close = () => {
    form.reset();
    onOpenChange(false);
  };

  const onSubmit = (values: RoleForm) => {
    const description = values.description.trim() || null;
    if (currentRow) {
      update.mutate(
        { id: currentRow.id, body: { name: values.name, description } },
        { onSuccess: close },
      );
      return;
    }
    create.mutate(
      { code: values.code, name: values.name, description, permission_codes: [] },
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
          <DialogTitle>{isEdit ? "编辑角色" : "新建角色"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "修改名称与说明。" : "创建后在“绑定权限”里勾选权限码。"}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id="role-form"
            data-testid="role-form"
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>角色码</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="例如 auditor"
                      className="font-mono"
                      autoComplete="off"
                      disabled={isEdit}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>代码里引用的稳定标识, 创建后不可修改。</FormDescription>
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
                    <Input placeholder="例如 审计员" autoComplete="off" {...field} />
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
                    <Textarea placeholder="这个角色是给谁用的, 负责什么" rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>
            取消
          </Button>
          <Button type="submit" form="role-form" disabled={create.isPending || update.isPending}>
            {isEdit ? "保存" : "创建"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
