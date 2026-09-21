import { buttonVariants } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function HomePage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">轻量 DDD 全栈基座</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        后端 FastAPI + SQLAlchemy 2.0, 模块化单体, 每个模块四层(domain / application /
        infrastructure / interface), 配置按 profile 分 YAML。前端 React + shadcn/ui, 接口类型由
        openapi 生成, 目录按 feature 与后端模块一一对应。
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        orders 是参考模块: 一个带明细行与状态流转(草稿 / 已确认 / 已取消)的订单。 新业务用
        scripts/new-module.mjs 生成同样的骨架往外长。
      </p>
      <div className="mt-6">
        <Link to="/orders" className={buttonVariants({ variant: "outline" })}>
          打开订单参考页
        </Link>
      </div>
    </div>
  );
}
