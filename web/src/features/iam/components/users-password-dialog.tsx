import { PasswordInput } from "@/components/password-input";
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
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { User } from "../api";
import { useUserMutations } from "../hooks";

const PASSWORD_MIN = 6;

const formSchema = z
  .object({
    password: z.string().min(PASSWORD_MIN, `密码至少 ${PASSWORD_MIN} 位`),
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, {
    message: "两次输入不一致",
    path: ["confirm"],
  });
type PasswordForm = z.infer<typeof formSchema>;

// 管理员重置某个用户的密码(不需要旧密码)。
export function UsersPasswordDialog({
  currentRow,
  open,
  onOpenChange,
}: {
  currentRow: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { update } = useUserMutations();
  const form = useForm<PasswordForm>({
    resolver: zodResolver(formSchema),
    defaultValues: { password: "", confirm: "" },
  });

  const onSubmit = (values: PasswordForm) =>
    update.mutate(
      { id: currentRow.id, body: { password: values.password } },
      {
        onSuccess: () => {
          form.reset();
          onOpenChange(false);
        },
      },
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-start">
          <DialogTitle>重置密码</DialogTitle>
          <DialogDescription>
            为 <span className="font-medium text-foreground">{currentRow.username}</span>{" "}
            设置新密码, 旧密码立即失效。
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id="user-password-form"
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>新密码</FormLabel>
                  <FormControl>
                    <PasswordInput autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="confirm"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>确认新密码</FormLabel>
                  <FormControl>
                    <PasswordInput autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button type="submit" form="user-password-form" disabled={update.isPending}>
            重置
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
