import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="py-16">
      <h1 className="text-xl font-semibold">页面不存在</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        没有这个路径。
        <Link to="/" className="ml-1 underline underline-offset-4">
          回到主页
        </Link>
      </p>
    </div>
  );
}
