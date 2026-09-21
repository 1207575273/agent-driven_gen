import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

// 错误页统一形态: 大号状态码 + 一句说明 + 返回 / 回首页。
function ErrorPage({
  code,
  title,
  description,
}: { code: string; title: string; description: string }) {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-[6rem] leading-tight font-bold tabular-nums">{code}</h1>
      <span className="font-medium">{title}</span>
      <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      <div className="mt-6 flex gap-3">
        <Button variant="outline" onClick={() => navigate(-1)}>
          返回上一页
        </Button>
        <Button onClick={() => navigate("/")}>回到工作台</Button>
      </div>
    </div>
  );
}

export function NotFoundError() {
  return (
    <ErrorPage code="404" title="页面不存在" description="链接可能已失效, 或者页面被移动了。" />
  );
}

export function ForbiddenError() {
  return (
    <ErrorPage
      code="403"
      title="没有访问权限"
      description="当前账号的角色不包含这个页面所需的权限码, 请联系管理员分配。"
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
      title="出了点问题"
      description="页面渲染失败, 刷新一下; 若持续出现请反馈给管理员。"
    />
  );
}
