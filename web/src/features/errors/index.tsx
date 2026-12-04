import { Main } from "@/components/layout/main";
import { Button } from "@/components/ui/button";
import { Link, useNavigate } from "react-router-dom";

function ErrorPage({
  code,
  title,
  description,
}: { code: string; title: string; description: string }) {
  const navigate = useNavigate();
  return (
    <Main className="flex min-h-[min(28rem,76dvh)] flex-col justify-center">
      <section className="grid max-w-3xl overflow-hidden rounded-xl border bg-card @xl/content:grid-cols-[10rem_minmax(0,1fr)]">
        <p className="flex items-center bg-shell px-5 py-4 font-mono text-4xl font-semibold text-primary tabular-nums @xl/content:justify-center @xl/content:text-5xl">
          {code}
        </p>
        <div className="min-w-0 p-5 @lg/content:p-8">
          <h1 className="text-2xl font-semibold tracking-tight @lg/content:text-3xl">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/">回到工作台</Link>
            </Button>
            <Button variant="outline" onClick={() => navigate(-1)}>
              返回上一页
            </Button>
          </div>
        </div>
      </section>
    </Main>
  );
}

export function NotFoundError() {
  return <ErrorPage code="404" title="页面不存在" description="链接可能已失效，或页面已移动。" />;
}

export function ForbiddenError() {
  return (
    <ErrorPage
      code="403"
      title="没有访问权限"
      description="当前账号缺少此页面所需的权限。需要访问时，请联系管理员。"
    />
  );
}

export function UnauthorizedError() {
  return <ErrorPage code="401" title="登录已失效" description="请重新登录后再试。" />;
}

export function GeneralError() {
  return (
    <ErrorPage
      code="500"
      title="页面没有正常加载"
      description="请刷新页面。如果问题持续，请联系管理员。"
    />
  );
}
