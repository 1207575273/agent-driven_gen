import { Main, PageHeader } from "@/components/layout/main";
import { THEME_OPTIONS } from "@/components/theme-options";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, initials } from "@/lib/utils";
import { useTheme } from "next-themes";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import type { Me } from "../api";
import { useMe } from "../auth/hooks";
import { ALL_PERMISSIONS } from "../auth/permissions";
import { ChangePasswordForm } from "../components/change-password-form";

const TABS = ["profile", "security", "appearance"] as const;
const PANEL =
  "min-w-0 p-4 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring @lg/content:p-6";
const SECTION_LAYOUT =
  "grid items-start gap-4 @2xl/content:grid-cols-[minmax(9rem,1fr)_minmax(0,2fr)] @2xl/content:gap-8";
const SECTION_TITLE = "text-lg font-semibold tracking-tight";
const TAB_TRIGGER =
  "h-full rounded-none px-3 text-sm after:bg-primary-emphasis group-data-[orientation=horizontal]/tabs:after:bottom-0 @lg/content:flex-none @lg/content:px-5";

function ProfileField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5 py-3 text-sm @lg/content:grid-cols-[7rem_minmax(0,1fr)] @lg/content:gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function PermissionDetails({ codes }: { codes: string[] }) {
  if (codes.includes(ALL_PERMISSIONS)) {
    return <span className="font-medium text-primary-emphasis">全部权限</span>;
  }
  if (codes.length === 0) {
    return <span className="text-muted-foreground">未分配权限</span>;
  }
  return (
    <details>
      <summary className="w-fit cursor-pointer rounded-sm font-medium text-primary-emphasis focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
        查看 {codes.length} 项权限
      </summary>
      <ul className="mt-3 flex flex-wrap gap-2">
        {codes.map((code) => (
          <li
            key={code}
            className="max-w-full rounded-sm bg-muted px-2 py-1 font-mono text-xs [overflow-wrap:anywhere]"
          >
            {code}
          </li>
        ))}
      </ul>
    </details>
  );
}

function AccountIdentity({ me }: { me: Me }) {
  return (
    <section
      aria-label="当前账号"
      className="flex items-center gap-3 rounded-t-lg bg-shell px-4 py-5 text-shell-foreground @lg/content:gap-4 @lg/content:px-6 @lg/content:py-6"
    >
      <Avatar className="size-11 @lg/content:size-14">
        <AvatarFallback className="bg-shell-raised text-lg font-semibold text-primary">
          {initials(me.display_name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <h2 className="text-lg font-semibold tracking-tight @lg/content:text-2xl">
          {me.display_name}
        </h2>
        <p className="mt-1 text-sm text-shell-muted">@{me.username}</p>
      </div>
      <dl className="shrink-0 border-l border-shell-line pl-3 @lg/content:pl-5">
        <dt className="text-xs text-shell-muted">账号状态</dt>
        <dd className={cn("mt-1 text-sm font-medium", me.is_active && "text-primary")}>
          {me.is_active ? "启用" : "停用"}
        </dd>
      </dl>
    </section>
  );
}

function AccountProfile({ me }: { me: Me }) {
  return (
    <div className={SECTION_LAYOUT}>
      <h2 className={SECTION_TITLE}>角色与权限</h2>
      <dl className="min-w-0 divide-y border-y">
        <ProfileField label="角色">
          {me.roles.length > 0 ? (
            <ul className="flex flex-wrap gap-x-3 gap-y-1">
              {me.roles.map((role) => (
                <li key={role.code} className="max-w-full [overflow-wrap:anywhere]">
                  {role.name}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted-foreground">未分配角色</span>
          )}
        </ProfileField>
        <ProfileField label="访问权限">
          <PermissionDetails codes={me.permission_codes} />
        </ProfileField>
      </dl>
    </div>
  );
}

function ThemeSample({ dark = false, split = false }: { dark?: boolean; split?: boolean }) {
  return (
    <span
      className={cn(
        "absolute inset-0 grid grid-cols-[24%_1fr] bg-shell-foreground text-shell",
        dark && "bg-shell-raised text-shell-foreground",
        split && "[clip-path:inset(0_0_0_50%)]",
      )}
    >
      <span className="flex flex-col gap-1 border-r border-shell-line bg-shell p-1.5 @2xl/content:gap-2 @2xl/content:p-2">
        <span className="h-1 w-2/3 bg-primary" />
        <span className="h-0.5 w-full bg-shell-muted/60" />
        <span className="h-0.5 w-2/3 bg-shell-muted/60" />
      </span>
      <span className="flex flex-col gap-1 p-1.5 @2xl/content:gap-2 @2xl/content:p-3">
        <span className="mb-1 h-1 w-1/2 bg-current opacity-75" />
        <span className="h-px w-full bg-current opacity-35" />
        <span className="h-px w-full bg-current opacity-35" />
        <span className="h-px w-2/3 bg-current opacity-35" />
      </span>
    </span>
  );
}

function ThemePreview({ value }: { value: (typeof THEME_OPTIONS)[number]["value"] }) {
  return (
    <span
      aria-hidden="true"
      data-theme-preview={value}
      className="relative block h-12 w-[4.5rem] overflow-hidden rounded-sm border border-shell-line/30 @2xl/content:col-span-2 @2xl/content:h-20 @2xl/content:w-full"
    >
      <ThemeSample dark={value === "dark"} />
      {value === "system" && <ThemeSample dark split />}
    </span>
  );
}

function ThemePreferences() {
  const { theme, setTheme } = useTheme();
  return (
    <>
      <h2 className={SECTION_TITLE}>界面主题</h2>
      <p className="mt-1 text-sm text-muted-foreground">设置仅保存在此浏览器。</p>
      <RadioGroup
        value={theme ?? "system"}
        onValueChange={setTheme}
        aria-label="界面主题"
        className="mt-4 gap-2 @2xl/content:grid-cols-3 @2xl/content:gap-3"
      >
        {THEME_OPTIONS.map(({ value, label, description }) => (
          <Label
            key={value}
            htmlFor={`theme-choice-${value}`}
            className="grid min-w-0 cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-md border p-2.5 font-normal hover:bg-muted/50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring has-[button[data-state=checked]]:border-primary-emphasis has-[button[data-state=checked]]:bg-primary-subtle @2xl/content:grid-cols-[minmax(0,1fr)_auto] @2xl/content:gap-3 @2xl/content:p-3"
          >
            <ThemePreview value={value} />
            <span className="grid min-w-0 gap-1">
              <span className="font-medium">{label}</span>
              <span
                className="text-xs leading-4 text-muted-foreground"
                id={`theme-description-${value}`}
              >
                {description}
              </span>
            </span>
            <RadioGroupItem
              id={`theme-choice-${value}`}
              value={value}
              aria-label={label}
              aria-describedby={`theme-description-${value}`}
            />
          </Label>
        ))}
      </RadioGroup>
    </>
  );
}

export function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((candidate) => candidate === params.get("tab")) ?? "profile";
  const { data: me } = useMe();

  return (
    <Main>
      <PageHeader title="设置" description="查看账号、修改密码或调整界面外观。" />
      <Tabs
        value={tab}
        onValueChange={(value) => setParams(value === "profile" ? {} : { tab: value })}
        activationMode="manual"
        className="max-w-5xl gap-0 rounded-lg border bg-card"
      >
        {me && <AccountIdentity me={me} />}
        <TabsList
          aria-label="设置分类"
          variant="line"
          className="w-full justify-start gap-0 border-b px-1 py-0 group-data-[orientation=horizontal]/tabs:h-12 @lg/content:px-2"
        >
          <TabsTrigger value="profile" className={TAB_TRIGGER}>
            个人资料
          </TabsTrigger>
          <TabsTrigger value="security" className={TAB_TRIGGER}>
            安全
          </TabsTrigger>
          <TabsTrigger value="appearance" className={TAB_TRIGGER}>
            外观
          </TabsTrigger>
        </TabsList>
        <TabsContent value="profile" className={PANEL}>
          {me && <AccountProfile me={me} />}
        </TabsContent>
        <TabsContent value="security" className={PANEL}>
          <div className={SECTION_LAYOUT}>
            <div>
              <h2 className={SECTION_TITLE}>修改密码</h2>
              <p className="mt-1 text-sm text-muted-foreground">输入当前密码以验证身份。</p>
            </div>
            <ChangePasswordForm />
          </div>
        </TabsContent>
        <TabsContent value="appearance" className={PANEL}>
          <ThemePreferences />
        </TabsContent>
      </Tabs>
    </Main>
  );
}
