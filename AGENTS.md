# AGENTS.md(项目工程宪法)

项目优先于全局。全程中文,禁 emoji(状态 [PASS]/[FAIL],箭头 ->)。这是一个**轻量 DDD 全栈基座**,用来批量孵化业务系统,面向快速开发、快速迭代;KISS & YAGNI,不预置鉴权/部署/业务横切。

## 一、后端硬约束(`server/`)

- **模块化单体 + 四层**:业务按限界上下文放 `app/modules/<name>/`,模块内固定 `domain / application / infrastructure / interface`,依赖只能向内;横切能力与工具函数放 `app/platform/`,平台层禁止 import 业务模块。模块在 `app/modules/registry.py` 的 `AVAILABLE` 登记,由配置 `modules.enabled` 决定启用哪些;`node scripts/new-module.mjs <name>` 生成骨架并自动登记两处。
- **轻量 = 不做聚合根、不做领域事件、不做 CQRS**:domain 是单纯的核心建模(实体 + 不变量 + 状态流转 + 仓储 Protocol)。
- **ORM = SQLAlchemy 2.0 声明式**(`domain/model.py` 是逻辑模型单一来源,`migrations/` 是物理 DB 历史),**DTO = Pydantic**(Create / Update / Public),建表走 Alembic。
- **0 物理外键**:关联在 ORM 里用 `foreign()` 声明,关联列建索引,删父记录前应用层显式检查子记录。
- **RBAC 由 `modules/iam` 提供**:模块在 `domain/permissions.py` 声明权限码并挂到 `Module(permissions=...)`;每条路由 `dependencies=[require_permissions(...)]`;测试用 `admin_client` / `member_client` 夹具。
- **事务边界只在 `UnitOfWork.commit()`**,应用服务显式调用;仓储只 flush。
- **只用 GET/POST**:更新 `POST /{id}/update`,状态流转 `POST /{id}/<动作>`,删除 `POST /{id}/delete`。
- **列表一律服务端分页 / 过滤 / 排序**:查询 DTO 继承 `platform.pagination.PageQuery`,`sort` 用 `Literal` 白名单;前端表格 manual 模式 + URL 同步,禁止拉全量本地筛。
- **异常**:抛 `platform.exceptions` 的 `DomainError / NotFoundError / ConflictError` 子类,全局处理器映射为 `{detail, code}`;禁吞异常。
- **配置 = YAML 分 profile**:`server/config/application.yaml` + `application-{dev,test,prod}.yaml`,`APP_PROFILE` 选 profile,环境变量 `APP_<段>__<键>` 覆盖,支持 `${ENV:default}` 占位符。

## 二、前端硬约束(`web/`)

Vite + React 18 + TS strict + Tailwind v4 + shadcn/ui。目录按 feature 切(与后端模块同名);接口类型由 `pnpm gen:api` 生成,不手写;服务端数据只走 React Query;表单 react-hook-form + zod,表格 @tanstack/react-table。禁 `any`,UI 与逻辑分离。

## 三、质量与规范

后端 `Ruff + mypy(strict) + pytest`(覆盖率 >=80%)、前端 `Biome + tsc + Vitest`,一键 `pnpm check`(不拦提交)。命名用业务语义,卫语句(嵌套 <=3),魔法值提常量,日志脱敏。

## 四、Agent 与运行

**简单需求直接在主会话干完,不启动流水线**;仅当多模块、需求模糊或工作量大时才拆到 agent:`需求 -> 架构 -> [后端 / 前端] -> 测试`(见 `.codex/agents/`)。走流水线时产出任务文档到 `docs/<YYYYMMDDHHMMSS-任务>/{需求,架构,前端,后端,测试}/`,规范见 `docs/README.md`。开发 `pnpm dev`(单端口,见 `ports.json`),生产 `pnpm build` + `pnpm start`(profile=prod,后端同源托管前端 + API)。提交遵循 Conventional Commits。

## 五、Shell 约定

本项目不再维护任何 `.sh` 脚本, 一律走根 `package.json` 的 pnpm 脚本(`dev / build / start / stop / check / gen:api / new:module / deploy:*`), 实现放 `scripts/*.mjs`。Windows 上执行命令优先用 **Git Bash** 语法(正斜杠路径、Unix 工具链),不用 PowerShell cmdlet。
