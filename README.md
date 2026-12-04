# 轻量 DDD 全栈基座

一套用来**批量孵化业务系统**的全栈基座:后端 FastAPI + SQLAlchemy 2.0(模块化单体、模块内四层),前端 Vite + React + Tailwind v4 + shadcn/ui,配置像 Spring Boot 一样按 profile 分 YAML,契约由 openapi 生成,RBAC(用户 / 角色 / 权限码 / 登录)开箱即用,新模块一条命令出骨架。fork 出去就能直接往里长业务。

基座保证三件事:**开箱能跑通**(含登录与权限)、**结构可预期**(读一个模块就会读所有模块)、**写不进烂代码**(硬性质量闸门)。

## 技术栈

| 层 | 选型 |
|---|---|
| Monorepo | pnpm workspace(`web`)+ uv(`server`),根 `package.json` 是唯一入口 |
| 后端 | FastAPI + SQLAlchemy 2.0(async)+ Alembic + SQLite(WAL;库统一在 `server/data/<profile>.db`;换 `database.url` 即切 PostgreSQL) |
| 后端结构 | `platform/`(横切能力与工具函数)+ `modules/<name>/{domain,application,infrastructure,interface}` |
| RBAC | `modules/iam`:用户 -> 角色 -> 权限码(`resource:action`,`*` 通配);JWT 登录;`require_permissions()` 守卫;种子迁移建 `platform_admin` / `member` 角色与初始管理员 |
| 配置 | `server/config/application.yaml` + `application-{dev,test,prod}.yaml`,`APP_PROFILE` 切换,环境变量覆盖,`${ENV:default}` 占位符 |
| 后端质量 | Ruff + mypy(strict)+ pytest(覆盖率 >= 80%) |
| 前端 | Vite + React 19 + TypeScript(strict)+ Tailwind v4 + shadcn/ui + tw-animate-css + React Query + react-hook-form/zod + @tanstack/react-table + sonner |
| 契约 | `pnpm gen:api`:后端导出 openapi.json -> openapi-typescript 生成 `web/src/client/`,前端不手写接口类型 |
| 前端质量 | Biome + tsc + Vitest |
| 基座能力 | request-id 追踪、structlog(控制台 + JSONL 滚动)、统一异常映射 `{detail, code}`、分页信封、进程内定时任务、启动即迁移 |

## 前置条件

使用 **Node.js 24.22.3**(与 CI 和 Docker 前端构建一致)、**pnpm**(版本见根 `package.json` 的 `packageManager`)和 **uv**(管理 Python 3.12,本机不需要预装 Python)。

```bash
corepack enable pnpm
#   Windows(PowerShell): powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
#   macOS / Linux:        curl -LsSf https://astral.sh/uv/install.sh | sh
node -v && pnpm -v && uv --version
pnpm install && uv sync --directory server
```

> Windows 用户日常用 **Git Bash** 执行 `pnpm` 命令。仓库根没有任何 `.sh`,一切入口都在根 `package.json` 的 scripts 里。

## 快速开始

```bash
pnpm dev          # 起 server(8901, profile=dev)+ web(8911), 端口见 ports.json
pnpm check        # 前后端全部质量闸门
pnpm build && pnpm start   # 生产: 前端打进 server/static, 单进程同源托管(profile=prod)
pnpm stop         # 杀掉占用 ports.json 端口的残留进程
```

首次启动时迁移会自动建表并写入种子数据:角色 `platform_admin`(权限 `*`)、`member`(无管理权限),以及管理员账号 **admin / admin123**(dev 默认,登录后请改密码;prod 必须用环境变量 `ADMIN_PASSWORD` 与 `JWT_SECRET` 注入,缺了拒绝启动)。

Docker:`pnpm deploy:up`(= `docker compose -f deploy/docker-compose.yml up -d --build`);`pnpm deploy:logs` / `pnpm deploy:down`。

## 目录结构

```
server/
  config/                      application.yaml(common)+ application-{dev,test,prod}.yaml
  app/
    main.py                    组装: 日志 / 异常 / 中间件 / 路由 / 静态托管 / lifespan(迁移 + 定时任务)
    api.py                     集中挂路由: platform.health + registry 里的各模块
    platform/                  平台层: config logging middleware exceptions db uow pagination
                               security(argon2 + JWT) scheduler migrate health module time
    modules/
      registry.py              AVAILABLE: 代码里登记"有哪些"模块; 开哪些看 config 的 modules.enabled
      iam/                     RBAC 基座模块, 四层齐全
        domain/                model.py(User / Role / RolePermission) permissions.py(权限码目录) exceptions.py repository.py
        application/           schemas.py auth_service.py user_service.py role_service.py permission_service.py
        infrastructure/        repository.py(SQLAlchemy 实现)
        interface/             router.py(/auth /users /roles /permissions) guards.py(守卫) deps.py
        tests/                 test_domain test_service test_api
  tests/                       平台层测试
  migrations/                  Alembic: 0000 建表, 0001 种子(系统角色 + 管理员), 启动时自动 upgrade head
web/
  src/app/                     providers / layout / routes(含登录守卫)
  src/components/ui/           shadcn 生成组件
  src/lib/                     cn()、openapi-fetch 客户端(自动带 Bearer, 401 回登录页)
  src/client/                  生成的契约类型(不手写)
  src/features/iam/            登录 / 用户管理 / 角色与权限管理
scripts/                       dev / start / stop / gen-api / new-module(.mjs)
deploy/                        Dockerfile + Dockerfile.dockerignore + docker-compose.yml
e2e/                           Playwright 端到端测试(按需)
docs/                          任务文档; 架构单一事实源在 docs/20260921180000-轻量DDD基座/
```

## 后端约定

**四层,依赖只能向内**:`interface -> application -> domain <- infrastructure`,所有层可依赖 `platform`,`platform` 禁止 import 任何模块。

- **domain**:SQLAlchemy 2.0 声明式实体(字段只声明一次,同时是领域模型与 ORM 映射),业务规则写在实体方法里;领域异常继承 `platform.exceptions`;仓储接口是 `Protocol`;`permissions.py` 声明本模块的权限码。
- **application**:Pydantic DTO(`XxxCreate / XxxUpdate / XxxPublic`);用例服务一个方法一个用例:取实体 -> 调实体方法 -> 仓储 -> `await uow.commit()` -> 映射 DTO 返回。
- **infrastructure**:仓储的 SQLAlchemy 实现,只 flush 不 commit。
- **interface**:路由只收参 / 调 service / 返 DTO,每条路由 `dependencies=[require_permissions("ticket:read")]`;`deps.py` 装配 `uow -> repository -> service`。
- **轻量 DDD = 不做聚合根、领域事件、CQRS**;**0 物理外键**:关联在 ORM 里用 `foreign()` 声明,关联列建索引,删父记录前应用层显式检查子记录。
- **建模在 domain,DB 层是迁移**:`domain/model.py` 是逻辑模型单一来源,`alembic revision --autogenerate` 推导物理表,`migrations/` 是数据库的真实历史。
- **事务边界只在 `UnitOfWork.commit()`**;**异常**由全局处理器映射为 `{detail, code}`(400 / 401 / 403 / 404 / 409)。

**HTTP 只用 GET / POST**:更新 `POST /{id}/update`,动作 `POST /{id}/<动作>`,删除 `POST /{id}/delete`。

**列表一律服务端分页 / 过滤 / 排序**:查询参数是一个继承 `platform.pagination.PageQuery` 的 DTO(`limit / offset / sort / order` + 模块自己的过滤字段,如 `q / is_active / role`),路由写 `params: Annotated[UserListQuery, Query()]`;`sort` 用 `Literal[...]` 白名单,非法值 422;仓储的 `list(query)` 与 `count(query)` 共用同一组过滤条件,返回 `Page[T] = {items, total, limit, offset}`。前端表格用 manual 模式把状态映射成这些参数并同步到 URL。

## RBAC(iam 模块)

- **权限码**:各模块在 `domain/permissions.py` 用 `PermissionDef("ticket:read", "...")` 声明并挂到 `Module(permissions=...)`,`GET /permissions` 汇总成目录;不建表。
- **角色**绑定权限码,`*` = 全部;**用户**绑定角色。`platform_admin` / `member` 是系统角色,不可删除;仍有用户持有的角色也不可删除。
- **守卫**:`from app.modules.iam.interface.guards import CurrentUserDep, require_permissions`。每次请求按令牌里的用户 id 回库,停用用户 / 改角色即时生效。
- **接口**:`POST /auth/login`、`GET /auth/me`、`POST /auth/change-password`;`/users` CRUD + `POST /users/{id}/roles`;`/roles` CRUD + `POST /roles/{id}/permissions`;`GET /permissions`。
- **配置** `auth` 段:`jwt_secret`(prod 必填 `JWT_SECRET`)、`access_token_minutes`、`bootstrap_admin_username/password`(种子迁移用)。

## 配置(Spring Boot 风格)

- profile 由 `APP_PROFILE` 决定(默认 dev;`pnpm start` / Docker 为 prod;pytest 自动 test)。
- 加载顺序:代码默认 < `application.yaml` < `application-{profile}.yaml` < `.env` < 环境变量 `APP_<段>__<键>`。嵌套键深度合并,YAML 支持 `${ENV:默认值}` 占位符。
- `modules.enabled` 决定挂哪些业务模块;写了未登记的名字启动即报错。
- 代码里只用 `from app.platform.config import settings`;新配置项先加 Settings 模型再写 YAML。

### 数据库文件在哪

| profile | 位置 | 说明 |
|---|---|---|
| dev | `server/data/dev.db` | `pnpm dev` 首次启动自动建表 + 种子 |
| test | `server/data/test.db` | 仅手动 `APP_PROFILE=test` 起服务时落盘;pytest 用内存库,不产生文件 |
| prod | `server/data/prod.db` | `pnpm start` / Docker(挂 `app-data` 卷);设 `DATABASE_URL` 即切 PostgreSQL |

WAL 模式下运行中会多出 `xxx.db-wal`(未合并写入)和 `xxx.db-shm`(共享内存索引)两个伴生文件,它们是数据库的一部分:备份三个一起拷,清库三个一起删,进程正常退出后自动合并回 `.db`。整个 `server/data/` 已 gitignore,目录不存在时启动自动创建。

## 预装的常用库

按"任何业务系统都可能用到"挑的,按类别分组在 `server/pyproject.toml`,用不上的直接删行再 `uv sync`。

| 类别 | 库 | 用途 |
|---|---|---|
| 数据库 | sqlalchemy[asyncio]、alembic、aiosqlite、asyncpg | 默认 SQLite,切 PostgreSQL 不用再装驱动 |
| 认证 | pyjwt、pwdlib[argon2] | 令牌与密码哈希 |
| 通用 | httpx、tenacity、orjson、structlog、jinja2、aiofiles、python-multipart、email-validator、apscheduler | 外部调用与重试、JSON、日志、模板 / 报表 / 邮件、异步文件、上传、定时任务 |
| 数据处理 | pandas、numpy、openpyxl | 分析 / 清洗 / Excel 导入导出 |
| 爬虫 | httpx、curl_cffi、beautifulsoup4、lxml、parsel、playwright | 请求(curl_cffi 模拟浏览器 TLS 指纹)、HTML 解析、CSS / XPath 选择器、动态页面(浏览器按需 `cd server && uv run playwright install chromium`) |
| 类型存根(dev) | pandas-stubs、types-openpyxl、types-aiofiles、lxml-stubs、asyncpg-stubs、types-pyyaml | mypy strict 下直接可用 |

没预装 Scrapy:它自带 Twisted 事件循环,和 FastAPI 同进程会冲突。抓取按三档走:小规模 / 定时用 httpx + parsel 在进程内跑;需要执行 JS 用 playwright;全站、分布式、断点续爬另起独立 Scrapy 项目,由 Scrapyd 管进程、Redis 做队列与去重,基座只做任务网关。细节见 `docs/20260921180000-轻量DDD基座/架构/架构方案.md` 的"爬虫三档"。

## 加一个新模块

```bash
pnpm new:module tickets Ticket          # 后端四层 + 权限码 + 守卫 + 测试 + 前端 feature 骨架, 自动登记两处
# 1. 改 server/app/modules/tickets/domain/model.py 的字段与规则, 同步 application/schemas.py
cd server && uv run alembic revision --autogenerate -m "add tickets" && cd ..
pnpm gen:api                            # 2. 同步前端契约
# 3. 在 web/src/features/tickets/ 补页面, 挂到 src/app/routes.tsx; 在角色页把 ticket:read / ticket:write 绑给角色
pnpm check                              # 4. 全绿才算完成
```

## 前端约定

- **审美与交互底线**见 `docs/20260921180000-轻量DDD基座/前端/UI设计规范与经验.md`(从 shadcn-admin 等高星项目学来的规范 + 交付前自检清单),写页面前先读。
- 目录按 feature 切,与后端模块同名;`src/app/` 放路由 / 布局 / providers / 登录守卫。
- 接口类型来自 `src/client/schema.d.ts`,调用走 `src/lib/api.ts`(openapi-fetch + `unwrap()`,自动附带 Bearer,401 清 token 回登录页),**不手写接口类型**。
- 服务端数据只走 React Query;`/auth/me` 的 `permission_codes` 决定菜单与按钮显隐。
- 表单 react-hook-form + zod + shadcn Form;表格 @tanstack/react-table;提示 sonner;主题 next-themes。加组件:`cd web && pnpm dlx shadcn@latest add <name>`。

## 质量闸门

```bash
pnpm check            # = check:server + check:web
pnpm check:server     # ruff + mypy(strict) + pytest(覆盖率 >= 80%)
pnpm check:web        # biome + tsc + vitest
```

GitHub Actions(`.github/workflows/ci.yml`)在 push main / PR 时跑同样的三道闸门,外加 `deploy/Dockerfile` 构建验证;用 GitHub 托管 runner,私有仓库 Free 计划每月 2000 分钟免费。

后端测试夹具:`client`(匿名)、`admin_client`(平台管理员)、`member_client`(无管理权限),用真实 JWT 走真实守卫。平台层测试在 `server/tests/`,模块测试就近在 `modules/<name>/tests/`。

## Agent 团队(需求 -> 架构 -> 后端 / 前端 -> 测试)

Claude Code(`.claude/agents/*.md`、`.claude/CLAUDE.md`)与 Codex(`.codex/agents/*.toml`、`AGENTS.md`)两套任选。简单需求直接在主会话干完;多模块、需求模糊或工作量大时才拆到 Agent,产出任务文档到 `docs/<YYYYMMDDHHMMSS-任务>/`(规范见 `docs/README.md`)。

## 命令速查

```bash
pnpm dev / pnpm start / pnpm stop / pnpm build
pnpm deploy:up / deploy:logs / deploy:down   # Docker(deploy/)
pnpm check / pnpm check:server / pnpm check:web
pnpm gen:api                      # 后端契约 -> 前端类型
pnpm new:module <name> [Entity]   # 新模块骨架
cd server && uv run alembic revision --autogenerate -m "..."   # 迁移
APP_PROFILE=prod JWT_SECRET=... ADMIN_PASSWORD=... pnpm start   # 生产
```
