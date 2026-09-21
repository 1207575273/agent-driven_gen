import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { describeError } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useChangePassword } from "../auth/hooks";

const PASSWORD_MIN = 6;

const formSchema = z
  .object({
    old_password: z.string().min(1, "请输入当前密码"),
    new_password: z.string().min(PASSWORD_MIN, `新密码至少 ${PASSWORD_MIN} 位`),
    confirm: z.string(),
  })
  .refine((data) => data.new_password === data.confirm, {
    message: "两次输入不一致",
    path: ["confirm"],
  });
type PasswordForm = z.infer<typeof formSchema>;

// 当前用户自己改密码(需要旧密码)。
export function ChangePasswordForm() {
  const change = useChangePassword();
  const form = useForm<PasswordForm>({
    resolver: zodResolver(formSchema),
    defaultValues: { old_password: "", new_password: "", confirm: "" },
  });

  const onSubmit = (values: PasswordForm) =>
    change.mutate(
      { old_password: values.old_password, new_password: values.new_password },
      {
        onSuccess: () => {
          toast.success("密码已修改");
          form.reset();
        },
        onError: (error) => toast.error(describeError(error)),
      },
    );

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="max-w-sm space-y-4">
        <FormField
          control={form.control}
          name="old_password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>当前密码</FormLabel>
              <FormControl>
                <PasswordInput autoComplete="current-password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="new_password"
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
        <Button type="submit" disabled={change.isPending}>
          更新密码
        </Button>
      </form>
    </Form>
  );
}
