import { BrandDrawing } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ArrowRight, KeyRound, Users } from "lucide-react";
import { Link } from "react-router-dom";

export interface Figure {
  label: string;
  value: number | undefined;
  pending: boolean;
  to?: string;
  onRetry?: () => void;
}

function OverviewFigure({ label, value, pending, to, onRetry }: Figure) {
  const linked = to && !onRetry;
  return (
    <div
      className={cn(
        "relative min-w-0 rounded-md px-2.5 py-2",
        linked && "hover:bg-shell has-[:focus-visible]:bg-shell",
      )}
    >
      <dt className="text-sm font-medium text-shell-muted">
        {linked ? (
          <Link
            to={to}
            className="flex items-center justify-between gap-1.5 text-shell-foreground outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-shell-focus"
          >
            {label}
            <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-primary" />
          </Link>
        ) : (
          label
        )}
      </dt>
      <dd className="mt-1.5 flex min-h-11 flex-wrap items-center gap-x-2">
        {pending ? (
          <>
            <Skeleton className="h-8 w-14 bg-shell-line" />
            <output className="sr-only">正在加载{label}</output>
          </>
        ) : value === undefined ? (
          <span className="text-sm text-shell-muted">暂不可用</span>
        ) : (
          <span className="break-all text-4xl leading-none font-semibold tracking-tight tabular-nums @lg/content:text-5xl">
            {value}
          </span>
        )}
        {onRetry && (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-8 px-0 text-primary focus-visible:ring-shell-focus"
            aria-label={`重试加载${label}`}
            onClick={onRetry}
          >
            重试
          </Button>
        )}
      </dd>
    </div>
  );
}

function OverviewGroup({ type, figures }: { type: "accounts" | "access"; figures: Figure[] }) {
  const isAccounts = type === "accounts";
  const label = isAccounts ? "账号概况" : "访问控制";
  const Icon = isAccounts ? Users : KeyRound;
  return (
    <section aria-label={label} className="min-w-0 bg-shell-raised px-4 py-3.5 @lg/content:px-7">
      <h2 className="flex items-center gap-2.5 px-2.5 text-sm font-semibold">
        <Icon
          aria-hidden="true"
          className={cn("size-4", isAccounts ? "text-primary" : "text-brand-secondary")}
        />
        {label}
      </h2>
      <dl className="mt-2 grid grid-cols-2 gap-2 @lg/content:gap-4">
        {figures.map((figure) => (
          <OverviewFigure key={figure.label} {...figure} />
        ))}
      </dl>
    </section>
  );
}

export function WorkspaceOverview({ accounts, access }: { accounts: Figure[]; access: Figure[] }) {
  return (
    <section
      data-slot="workspace-overview"
      className="overflow-hidden rounded-xl bg-shell text-shell-foreground"
    >
      <div className="flex items-center justify-between gap-6 px-6 py-6 @lg/content:px-9 @lg/content:py-8">
        <div className="min-w-0">
          <h1 className="text-4xl leading-none font-semibold tracking-tight @lg/content:text-5xl">
            工作台
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-shell-muted">账号与访问权限概览。</p>
        </div>
        <BrandDrawing className="hidden h-32 w-auto shrink-0 @xl/content:block" />
      </div>
      {(accounts.length > 0 || access.length > 0) && (
        <div
          className={cn(
            "grid gap-px border-t border-shell-line bg-shell-line",
            accounts.length > 0 && access.length > 0 && "@2xl/content:grid-cols-2",
          )}
        >
          {accounts.length > 0 && <OverviewGroup type="accounts" figures={accounts} />}
          {access.length > 0 && <OverviewGroup type="access" figures={access} />}
        </div>
      )}
    </section>
  );
}
