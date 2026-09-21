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
import { useAuthToken } from "@/lib/auth-token";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { useLogin } from "../auth/hooks";

// 与后端 LoginRequest 对齐: 两个字段都非空
const loginSchema = z.object({
  username: z.string().min(1, "请输入用户名").max(64, "最多 64 个字符"),
  password: z.string().min(1, "请输入密码").max(128, "最多 128 个字符"),
});
type LoginValues = z.infer<typeof loginSchema>;

function useRedirectTarget(): string {
  const location = useLocation();
  const state = location.state as { from?: string } | null;
  return state?.from && state.from !== "/login" ? state.from : "/";
}

export function LoginPage() {
  const token = useAuthToken();
  const navigate = useNavigate();
  const target = useRedirectTarget();
  const login = useLogin();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  if (token !== null) {
    return <Navigate to={target} replace />;
  }

  const submit = (values: LoginValues) => {
    login.mutate(values, {
      onSuccess: () => navigate(target, { replace: true }),
      onError: (error) => toast.error(describeError(error)),
    });
  };

  return (
    <div className="flex min-h-full items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <h1 className="text-xl font-semibold tracking-tight">登录</h1>
        <p className="mt-1 text-sm text-muted-foreground">使用平台账号登录。</p>
        <Form {...form}>
          <form
            data-testid="login-form"
            onSubmit={form.handleSubmit(submit)}
            className="mt-6 flex flex-col gap-4"
          >
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>用户名</FormLabel>
                  <FormControl>
                    <Input autoComplete="username" autoFocus {...field} />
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
                    <Input type="password" autoComplete="current-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" disabled={login.isPending} className="mt-2">
              {login.isPending ? "登录中" : "登录"}
            </Button>
          </form>
        </Form>
      </div>
    </div>
  );
}
