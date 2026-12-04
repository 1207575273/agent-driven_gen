import { Main, PageHeader } from "@/components/layout/main";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { initials } from "@/lib/utils";
import { useTheme } from "next-themes";
import { useSearchParams } from "react-router-dom";
import { useMe } from "../auth/hooks";
import { ChangePasswordForm } from "../components/change-password-form";

const TABS = ["profile", "security", "appearance"] as const;
type Tab = (typeof TABS)[number];

const THEME_OPTIONS = [
  { value: "light", label: "浅色" },
  { value: "dark", label: "深色" },
  { value: "system", label: "跟随系统" },
] as const;

function isTab(value: string | null): value is Tab {
  return TABS.includes(value as Tab);
}

// 设置: 个人资料 / 安全 / 外观, 当前页签同步在 ?tab= 上, 可从菜单直达。
export function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = isTab(params.get("tab")) ? (params.get("tab") as Tab) : "profile";
  const { data: me } = useMe();
  const { theme, setTheme } = useTheme();

  return (
    <Main>
      <PageHeader title="设置" description="账号信息、密码与界面外观。" />
      <Tabs
        value={tab}
        onValueChange={(value) => setParams(value === "profile" ? {} : { tab: value })}
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger value="profile">个人资料</TabsTrigger>
          <TabsTrigger value="security">安全</TabsTrigger>
          <TabsTrigger value="appearance">外观</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6">
          {me && (
            <>
              <div className="flex items-center gap-4">
                <Avatar className="size-14">
                  <AvatarFallback className="text-lg">{initials(me.display_name)}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-lg font-medium">{me.display_name}</p>
                  <p className="text-sm text-muted-foreground">@{me.username}</p>
                </div>
              </div>
              <Separator />
              <dl className="grid max-w-2xl gap-4 text-sm sm:grid-cols-[120px_1fr]">
                <dt className="text-muted-foreground">角色</dt>
                <dd className="flex flex-wrap gap-1">
                  {me.roles.length ? (
                    me.roles.map((role) => (
                      <Badge key={role.code} variant="secondary" className="font-normal">
                        {role.name}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-muted-foreground">未分配</span>
                  )}
                </dd>
                <dt className="text-muted-foreground">权限码</dt>
                <dd className="flex flex-wrap gap-1">
                  {me.permission_codes.length ? (
                    me.permission_codes.map((code) => (
                      <Badge key={code} variant="outline" className="font-mono font-normal">
                        {code}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-muted-foreground">无</span>
                  )}
                </dd>
                <dt className="text-muted-foreground">状态</dt>
                <dd>{me.is_active ? "启用" : "停用"}</dd>
              </dl>
              <p className="text-xs text-muted-foreground">显示名与角色由管理员在“用户”页维护。</p>
            </>
          )}
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <div>
            <h2 className="text-base font-medium">修改密码</h2>
            <p className="text-sm text-muted-foreground">修改后其他设备需要重新登录。</p>
          </div>
          <Separator />
          <ChangePasswordForm />
        </TabsContent>

        <TabsContent value="appearance" className="space-y-4">
          <div>
            <h2 className="text-base font-medium">主题</h2>
            <p className="text-sm text-muted-foreground">选择界面配色, 设置保存在本浏览器。</p>
          </div>
          <Separator />
          <RadioGroup
            value={theme ?? "system"}
            onValueChange={setTheme}
            className="grid max-w-sm gap-3"
          >
            {THEME_OPTIONS.map((option) => (
              <Label
                key={option.value}
                className="flex items-center gap-3 rounded-md border p-3 has-[button[data-state=checked]]:border-primary-emphasis"
              >
                <RadioGroupItem value={option.value} />
                {option.label}
              </Label>
            ))}
          </RadioGroup>
        </TabsContent>
      </Tabs>
    </Main>
  );
}
