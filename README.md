# 轻量 DDD 全栈基座

一套用来**批量孵化业务系统**的全栈基座:后端 FastAPI + SQLAlchemy 2.0(模块化单体、模块内四层),前端 Vite + React + Tailwind v4 + shadcn/ui,配置像 Spring Boot 一样按 profile 分 YAML,契约由 openapi 生成,新模块一条命令出骨架。fork 出去就能直接往里长业务。

基座保证三件事:**开箱能跑通**、**结构可预期**(读一个模块就会读所有模块)、**写不进烂代码**(硬性质量闸门)。

## 技术栈

| 层 | 选型 |
|---|---|
| Monorepo | pnpm workspace(`web`)+ uv(`server`) |
| 后端 | FastAPI + SQLAlchemy 2.0(async)+ Alembic + SQLite(WAL,换 `database.url` 即切 PostgreSQL) |
| 后端结构 | `platform/`(横切能力与工具函数)+ `modules/<name>/{domain,application,infrastructure,interface}` |
| 配置 | `server/config/application.yaml` + `application-{dev,test,prod}.yaml`,`APP_PROFILE` 切换,环境变量覆盖,`${ENV:default}` 占位符 |
| 后端质量 | Ruff + mypy(strict)+ pytest(覆盖率 >= 80%) |
| 前端 | Vite + React 18 + TypeScript(strict)+ Tailwind v4 + shadcn/ui + tw-animate-css + React Query + react-hook-form/zod + @tanstack/react-table + sonner |
| 契约 | `pnpm gen:api`:后端导出 openapi.json -> openapi-typescript 生成 `web/src/client/`,前端不手写接口类型 |
| 前端质量 | Biome + tsc + Vitest |
| 基座能力 | request-id 追踪、structlog(控制台 + JSONL 滚动)、统一异常映射 `{detail, code}`、分页信封、进程内定时任务、启动即迁移 |

## 前置条件

只需两样:**Node.js(>= 18)+ pnpm** 与 **uv**(自带 Python 3.12,本机不需要预装 Python)。

```bash
# pnpm(Node 自带 Corepack):
corepack enable pnpm
# uv:
#   Windows(PowerShell): powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
#   macOS / Linux:        curl -LsSf https://astral.sh/uv/install.sh | sh

node -v && pnpm -v && uv --version   # 三个都有版本号即就绪
pnpm install && uv sync --directory server
```

> Windows 用户日常用 **Git Bash** 执行 `./xxx.sh` 与 `pnpm` 命令。

## 快速开始

```bash
./trust.sh        # 首次: 让本机 Claude Code 信任本项目(只写信任标记, 幂等)
pnpm dev          # 起 server(8901, profile=dev)+ web(8911), 端口见 ports.json
pnpm check        # 前后端全部质量闸门
pnpm build && pnpm start   # 生产: 前端打进 server/static, 单进程同源托管(profile=prod)
pnpm stop         # 杀掉占用 ports.json 端口的残留进程
```

端口各一个,被占用直接报错,不做候选探测。换端口改 `ports.json`;生产可 `PORT=80 pnpm start`。

Docker:`docker compose up -d`(前端构建 + 后端同源,SQLite 落 volume,`APP_PROFILE=prod`)。

## 目录结构

```
server/
  config/                      application.yaml(common)+ application-{dev,test,prod}.yaml
  app/
    main.py                    组装: 日志 / 异常 / 中间件 / 路由 / 静态托管 / lifespan(迁移 + 定时任务)
    api.py                     集中挂路由: platform.health + registry 里的各模块
    platform/                  平台层: config logging middleware exceptions db uow pagination
                               scheduler migrate health module security time
    modules/
      registry.py              启用的模块列表(新模块加一行)
      orders/                  参考模块, 四层齐全
        domain/                model.py(实体 + 规则 + 状态流转) exceptions.py repository.py(Protocol)
        application/           schemas.py(DTO) service.py(用例) jobs.py(定时任务)
        infrastructure/        repository.py(SQLAlchemy 实现)
        interface/             router.py(薄路由) deps.py(装配)
        tests/                 test_domain test_service test_api test_jobs
  tests/                       平台层测试
  migrations/                  Alembic(启动时自动 upgrade head)
web/
  src/app/                     providers / layout / routes
  src/components/ui/           shadcn 生成组件(pnpm dlx shadcn@latest add <name>)
  src/lib/                     cn()、openapi-fetch 客户端
  src/client/                  生成的契约类型(不手写)
  src/features/orders/         与后端模块同名: api.ts hooks.ts components/ pages/
scripts/
  dev.mjs start.mjs stop.mjs   开发 / 生产 / 停止
  gen-api.mjs                  契约同步
  new-module.mjs               生成新模块骨架
docs/                          任务文档(规范见 docs/README.md), 架构单一事实源在 docs/20260921180000-轻量DDD基座/
```

## 后端约定

**四层,依赖只能向内**:`interface -> application -> domain <- infrastructure`,所有层可依赖 `platform`,`platform` 禁止 import 任何模块。

- **domain**:SQLAlchemy 2.0 声明式实体(字段只声明一次),业务规则与状态流转写在实体方法里;领域异常继承 `platform.exceptions.DomainError`;仓储接口是 `Protocol`。不 import FastAPI、不 import DTO。
- **application**:Pydantic DTO(`XxxCreate / XxxUpdate / XxxPublic`,Public 用 `from_attributes=True`);用例服务一个方法一个用例:取实体 -> 调实体方法 -> 仓储 -> `await uow.commit()` -> 映射 DTO 返回。
- **infrastructure**:仓储的 SQLAlchemy 实现,只 flush 不 commit。
- **interface**:路由只收参 / 调 service / 返 DTO,不 try/except;`deps.py` 装配 `uow -> repository -> service`。
- **轻量 DDD = 不做聚合根、不做领域事件、不做 CQRS**。领域层就是单纯的核心建模。
- **事务边界只在 `UnitOfWork.commit()`**;**建表走 Alembic**(`uv run alembic revision --autogenerate -m "..."`);**异常**由全局处理器映射为 `{detail, code}`。

**HTTP 只用 GET / POST**:查询 GET(列表 `?limit=&offset=` 返回 `Page[T]`),写操作 POST;更新 `POST /{id}/update`,状态流转 `POST /{id}/confirm` 这类动作路径,删除 `POST /{id}/delete`。

## 配置(Spring Boot 风格)

```
server/config/application.yaml         common: 所有 profile 共享
server/config/application-dev.yaml     开发: 本地 SQLite, 回显 SQL, DEBUG
server/config/application-test.yaml    测试: pytest 自动启用
server/config/application-prod.yaml    生产: 库落 data/, 关 docs, ${DATABASE_URL:...} 占位符
```

- profile 由 `APP_PROFILE` 决定(默认 dev;`pnpm start` / Docker 为 prod;pytest 自动 test),等价于 `spring.profiles.active`。
- 加载顺序:代码默认 < common YAML < profile YAML < `.env` < 环境变量 `APP_<段>__<键>`(如 `APP_DATABASE__URL`)。嵌套键深度合并。
- YAML 支持 `${ENV_NAME}` / `${ENV_NAME:默认值}` 占位符。
- 代码里只用 `from app.platform.config import settings`;新配置项先加到 `platform/config.py` 的 Settings 模型,再写 YAML。

## 加一个新模块

```bash
pnpm new:module tickets Ticket          # 后端四层 + 测试 + 前端 feature 骨架, 自动登记 registry
# 1. 改 server/app/modules/tickets/domain/model.py 的字段与规则, 同步 application/schemas.py
cd server && uv run alembic revision --autogenerate -m "add tickets" && cd ..
pnpm gen:api                            # 2. 同步前端契约
# 3. 在 web/src/features/tickets/ 补页面, 挂到 src/app/routes.tsx
pnpm check                              # 4. 全绿才算完成
```

## 前端约定

- 目录按 feature 切,与后端模块同名;`src/app/` 放路由 / 布局 / providers。
- 接口类型来自 `src/client/schema.d.ts`,调用走 `src/lib/api.ts`(openapi-fetch + `unwrap()`),**不手写接口类型**。
- 服务端数据只走 React Query(feature 的 `hooks.ts`);组件只管渲染。
- 表单 react-hook-form + zod + shadcn Form;表格 @tanstack/react-table + shadcn Table;提示 sonner;主题 next-themes。
- 加组件:`cd web && pnpm dlx shadcn@latest add <name>`。

## 质量闸门

```bash
pnpm check            # = check:server + check:web
pnpm check:server     # ruff check + ruff format --check + mypy(strict) + pytest(覆盖率 >= 80%)
pnpm check:web        # biome + tsc + vitest
```

不拦提交,合并前自己跑。后端测试:平台层在 `server/tests/`,模块测试就近在 `modules/<name>/tests/`(domain 纯对象测、application 内存仓储 + FakeUnitOfWork、interface 用 httpx 集成测)。

## Agent 团队(需求 -> 架构 -> 后端 / 前端 -> 测试)

两套工具链任选:Claude Code(`.claude/agents/*.md`、`.claude/CLAUDE.md`)与 Codex(`.codex/agents/*.toml`、`AGENTS.md`)。5 个角色 Agent 在同一会话内按流水线协作,都开了项目级持久记忆(`.claude/agent-memory/` / `.codex/agent-memory/`)。

简单需求直接在主会话干完;多模块、需求模糊或工作量大时才拆到 Agent,每步产出任务文档到 `docs/<YYYYMMDDHHMMSS-任务>/{需求,架构,前端,后端,测试}/`(规范见 `docs/README.md`)。

## 命令速查

```bash
pnpm dev / pnpm start / pnpm stop / pnpm build
pnpm check / pnpm check:server / pnpm check:web
pnpm gen:api                      # 后端契约 -> 前端类型
pnpm new:module <name> [Entity]   # 新模块骨架
cd server && uv run alembic revision --autogenerate -m "..."   # 迁移
cd web && pnpm dlx shadcn@latest add <component>                # 加 UI 组件
APP_PROFILE=prod pnpm start       # 指定 profile
```
