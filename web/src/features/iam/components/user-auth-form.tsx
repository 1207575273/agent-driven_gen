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
import { Input } from "@/components/ui/input";
import { describeError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useLogin } from "../auth/hooks";

const formSchema = z.object({
  username: z.string().min(1, "请输入用户名"),
  password: z.string().min(1, "请输入密码"),
});
type LoginForm = z.infer<typeof formSchema>;

export function UserAuthForm({ className }: { className?: string }) {
  const login = useLogin();
  const form = useForm<LoginForm>({
    resolver: zodResolver(formSchema),
    defaultValues: { username: "", password: "" },
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) => login.mutate(values))}
        className={cn("grid gap-4", className)}
        aria-busy={login.isPending}
        data-testid="login-form"
      >
        <FormField
          control={form.control}
          name="username"
          render={({ field }) => (
            <FormItem>
              <FormLabel>用户名</FormLabel>
              <FormControl>
                <Input className="h-11" autoComplete="username" autoCapitalize="none" {...field} />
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
              <FormLabel>密码</FormLabel>
              <FormControl>
                <PasswordInput
                  className="[&>input]:h-11"
                  autoComplete="current-password"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {login.isError && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/30 px-3 py-2 text-sm"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            {describeError(login.error)}
          </p>
        )}
        <Button className="mt-1 h-11" disabled={login.isPending}>
          {login.isPending && <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />}
          {login.isPending ? "登录中" : "登录"}
        </Button>
      </form>
    </Form>
  );
}
