# MCP 远程工具子域实施方案

> **执行要求：** 使用 `superpowers:executing-plans` 或 `superpowers:subagent-driven-development` 按任务执行，测试先行。未授权时不创建提交。

**目标：** 现有项目增加默认关闭的 `/mcp`，受控客户端以专用短期凭证调用显式发布的业务只读用例。

**架构：** FastAPI 主应用挂载官方 SDK 的 Streamable HTTP 适配器。各启用模块声明工具，SDK 适配器复用 IAM 与业务应用服务。每次 POST 独立校验身份和权限，以同一个 UoW 完成身份查询和用例调用。

**技术栈：** Python 3.12、FastAPI、Pydantic 2、现有 PyJWT / SQLAlchemy UoW、官方 `mcp==2.3.0`、pytest 与 uv。

**设计依据：** 本文件「设计与接口」，落实已确认的「受控客户端先行」方案。

## 全局约束

- 只支持正式协议修订版 `2026-07-28`；按 `server/discover`、`tools/list`、`tools/call` 验收。服务端拒绝落入 SDK 旧版分发，未升级的受控客户端须升级后再接入。
- 新增模块默认不在 `modules.enabled`。只发布该列表中的模块声明的工具。依赖 IAM；配置不全或工具重名则启动失败。
- 现有业务层和 HTTP 接口保持兼容；不改前端、不建表、不加微服务、不加 Redis、不做 OAuth 授权服务器和自动 OpenAPI 发布。
- 只读不是权限豁免。客户端只能看到并调用其 IAM 权限允许的工具，调用时重查账号和权限。无权和未知工具采用同一种协议错误，避免泄露目录。
- Ruff、mypy strict、pytest 及 80% 覆盖率门槛沿用项目设置。

## 设计与接口

```mermaid
flowchart LR
    Client[受控 MCP 客户端] --> Entry[FastAPI POST /mcp]
    Entry --> Access[专用 JWT 校验与 IAM]
    Access --> SDK[官方 SDK 协议分发]
    Modules[启用模块的工具声明] --> SDK
    SDK --> Filter[按当前权限列出或调用]
    Filter --> UseCase[IAM list_role_page]
    REST[原 REST 角色接口] --> UseCase
    UseCase --> UOW[请求级 UnitOfWork]
```

| 项目 | 契约 |
| --- | --- |
| URL | `/mcp` 为唯一规范地址，不依赖重定向；`/mcp/` 保留并拒绝。未启用时返回 404，不落入 SPA。新版使用 POST，无 GET 或 DELETE 会话端点。 |
| 发布 | 模块通过 `Module.read_tools` 声明工具。声明包含唯一工具名、说明、业务权限、输入 DTO、输出 DTO 和异步处理器。输入和输出的根类型都必须是 JSON 对象，入参按声明的 JSON 类型校验。业务工具声明不依赖 SDK，结果按公开 DTO 序列化，处理器返回的子类附加字段不会出现在 MCP 响应中。 |
| 样例 | `iam_list_roles`，权限 `ROLE_READ`，输入 `RoleListQuery`，输出 `Page[RolePublic]`，复用 REST 查询服务。工具目录缓存提示为 private、0 ms。 |
| 身份 | 运维使用服务端命令查询已启用的 IAM 账号并签发；只给受控客户端交付短期令牌，不交付密钥。JWT 固定 HS256、固定签发者 `mcp-controlled`，含主体、签发时间、过期时间、受众和账号绑定值，默认 15 分钟，最长 30 分钟。独立密钥至少 32 字节且不得复用 REST 密钥。`aud` 等于规范 MCP 地址。REST 与 MCP 令牌不能互用。账号删除后复用同一 ID 不继承旧凭证；密码更新后重新签发。生产规范地址必须为 HTTPS，非生产仅环回允许 HTTP。 |
| 访问控制 | 启用 MCP 必须配置 `APP_MCP__AUDIENCE` 和 `APP_MCP__SIGNING_SECRET`。规范地址使用小写主机名并省略默认端口；请求的 Host 必须与规范地址的主机及端口部分完全一致。若携带 Origin，须与规范地址的源一致。不支持浏览器跨域接入。缺失、错误或停用凭证返回 `401` 和 Bearer challenge。 |
| 协议与业务错误 | 版本头缺失、重复或与正文版本不一致时返回 `400/-32020`；版本头与正文一致但不受支持时返回 `400/-32022` 并附支持版本。其他协议请求由 SDK 分发。工具参数校验和业务拒绝映射为 `isError: true`，不暴露原始参数、堆栈或内部 SQL。未知及无权工具统一返回 `-32602`，不执行处理器。审计仅记录已登记的工具名，不记录未知名称。 |
| 操作保护 | 请求体上限 64 KiB，超额返回 `413`。完整收包后核对活跃账号及凭证绑定，再按主体限频：每个进程以 60 秒为固定窗口，每个主体每窗口最多 60 次，超额 `429`。生产入口也需限流，该进程内计数不是滑动窗口或集群总配额。工具执行设 10 秒超时。审计记录调用者 ID、已知工具名、结果和耗时，不记录请求参数或令牌。开发 SQL 回显保留语句但隐藏绑定参数，应用的异常堆栈不输出局部变量。启动迁移沿用应用日志配置，不会关闭 JSONL 审计。 |

## 文件地图与施工步骤

### P0：入口、版本与配置，预计 1-2 小时

- `server/pyproject.toml`、`server/uv.lock`：Pin 官方 `mcp==2.3.0`；保留现有 `httpx`，由锁文件解析 SDK 自身依赖。
- `server/app/platform/config.py`、`server/config/application.yaml`：声明 `McpSettings`，`audience` 默认空字符串、`signing_secret` 默认空。唯一模块开关是 `modules.enabled`，默认仍为 `[iam]`。
- `server/app/modules/mcp/__init__.py`、`server/app/modules/registry.py`：登记 MCP 模块，不添加 REST 业务路由。
- `server/app/main.py`、`server/app/modules/mcp/interface/transport.py`：在 SPA 前注册 MCP 保留地址。只在启用时创建每应用实例的 SDK manager，进入同一个父 lifespan 中的运行上下文。
- `server/app/modules/mcp/tests/test_transport.py`：先写关闭和开通相关失败测试；启用后的客户端与用例测试在 P1 补齐。约定测试客户端带入 `MCP-Protocol-Version`、`Mcp-Method`、必要的 `Mcp-Name`，且与 body 一致。

```python
assert (await client.post("/mcp", json={})).status_code == 404
assert (await client.get("/mcp/")).status_code == 404
```

运行 `uv run --directory server pytest app/modules/mcp/tests/test_transport.py -o addopts='' -q`，先确认失败原因，再最小实现、复跑。

### P1：凭证、发布、调用与授权，预计 2-4 小时

- `server/app/modules/mcp/domain/policy.py`：集中前述凭证、体积、限额、超时约束。
- `server/app/modules/mcp/infrastructure/credentials.py`：对活跃 IAM 账号签发凭证，验签后返回已校验的主体和账号绑定值。请求使用当前账号复核绑定和凭证时效，避免同一编号被另一个账号复用后继承旧凭证，也避免在收包期间已过期的令牌开始执行工具。`server/app/modules/mcp/interface/issue_token.py` 提供仅供运维的 CLI，无 HTTP 签发接口。
- `server/app/platform/read_tool.py` 与 `server/app/platform/module.py`：声明 `ReadTool` 和 `define_read_tool`。利用泛型工厂把各用例的具体输入输出模型包成统一的 `ReadTool`，执行前校验输入，成功结果序列化为结构化内容与文本。
- `server/app/modules/iam/application/current_user.py`：抽取 `require_active_user(users, user_id) -> User` 供 IAM 守卫和 MCP 共享；REST 继续使用原令牌校验逻辑。`server/app/modules/iam/interface/mcp_tools.py` 声明 `iam_list_roles`，由 IAM 模块登记。
- `server/app/modules/mcp/application/catalog.py`：建立只读工具目录，重名拒绝；处理列表和执行时均依据 `user.has_permissions` 过滤。
- `server/app/modules/mcp/interface/transport.py`、`protocol.py`：校验来源和专用凭证，以 64 KiB 上限读取完整请求体后才查询 IAM。账号及绑定通过后按主体限频，再校验协议版本头与请求体的一致性。路由拒绝旧版和未知版本，其余协议分发交给官方 SDK。类型化 `Server` 回调复用请求级身份及 UoW，未知工具不回显请求中的名字。
- `server/app/modules/mcp/tests/test_credentials.py`、`test_transport.py`：先测无凭证或跨受众、过期/篡改、管理员可发现和调用、成员无法绕过、撤权后即时拒绝、非法分页和 REST 同值。复用根测试的内存 `session_factory`，并显式运行 MCP 传输生命周期；不能只覆盖 FastAPI `get_uow` 就假定 SDK 也使用测试 DB。

```python
assert (await rpc("tools/list", token=member_token)).json()["result"]["tools"] == []
assert (await rpc("tools/call", token=member_token, name="iam_list_roles")).json()["error"]["code"] == -32602
```

分组运行 `uv run --directory server pytest app/modules/mcp/tests -o addopts='' -q`，每组先红后绿。

### P2：运行手册、客户端互通和回归，预计 1-2 小时

1. 在本文件补齐启动、签发、调用和接入第二个模块的操作步骤。用真实 SDK 客户端对本地独立实例完成 HTTP 发现和调用，不访问生产数据库。
2. 在开发联调验证版本头与正文不匹配、无凭证、无权按名直调以及不允许的 Origin。以包含 SPA 构建产物的本地实例验证路由优先级，并在真实迁移后验证 JSONL 调用审计仍生效，且不包含令牌和工具参数。
3. 运行 `pnpm check:server`，记录测试和覆盖率，按项目规范归档。用一个仅测试用的第二个只读用例确认增加工具不需修改 MCP 路由。

## 受控客户端接入

1. 为接入方准备专用 IAM 账号，通过现有角色管理赋予所需权限。样例工具只需 `role:read`；不要为接入方便赋予 `*`。服务每次检查账号是否活跃和最新角色权限。停用账号或撤销权限立即影响后续请求。
2. 启用 `mcp` 模块时保留原有的模块列表。设置 `APP_MCP__AUDIENCE` 为客户端实际访问的完整地址，例如本地 `http://127.0.0.1:8901/mcp`，生产 `https://service.example.com/mcp`。实际端口以 `ports.json` 为准。配置和运维签发使用同一受众和签发密钥。用密码学随机数生成独立密钥，再由环境变量或部署密钥管理系统注入；不能提交或交给客户端。
3. 服务端签发短期专用访问令牌，经已有的受控密钥分发渠道交付。客户端通过 `Authorization: Bearer <token>` 发送凭证，不使用查询串或 cookie。客户端需要重新获取过期凭证；没有刷新令牌或 OAuth 自动续期。
4. 单 worker 的进程内调用限额不是集群总配额。生产反代按规范地址转发 `/mcp`，保留原始 `Host` 和 `MCP-Protocol-Version`、`Mcp-Method`、`Mcp-Name`、`Authorization`，在反代处落实 TLS、入口限流、请求体上限和读取超时，后端明文端口只对受信网络开放。应用的 10 秒限制只针对工具执行，不代替反代的读取超时。反代不要记录 `Authorization` 或请求体，也不要共享缓存鉴权后返回的工具列表。应用的调用审计为 `INFO`，生产需保留该级别并采集 JSONL 日志。

```mermaid
sequenceDiagram
    participant Operator as 运维
    participant CLI as 签发命令
    participant Client as 受控客户端
    participant MCP as MCP 入口
    participant IAM as IAM 和业务用例
    Operator->>CLI: 使用部署配置和账号 ID 签发
    CLI->>IAM: 查活跃账号并绑定凭证
    CLI-->>Operator: 短期令牌
    Operator-->>Client: 通过受控渠道分发令牌
    Client->>MCP: server/discover
    Client->>MCP: tools/list
    MCP->>IAM: 读取账号状态和权限
    MCP-->>Client: 仅返回可用工具
    Client->>MCP: tools/call
    MCP->>IAM: 重新鉴权并执行用例
    MCP-->>Client: 返回公开 DTO
```

### 本地启动与签发

在服务端 Git Bash 中执行。先通过受控方式把独立签发密钥注入 `APP_MCP__SIGNING_SECRET`，下列命令不生成或打印密钥：

```bash
export APP_PROFILE=dev
export APP_MODULES__ENABLED='["iam","mcp"]'
export APP_MCP__AUDIENCE='http://127.0.0.1:8901/mcp'
pnpm dev
```

客户端直接连后端 `8901` 端口，开发前端 `8911` 只代理 `/api`，不代理 `/mcp`。在使用同一 profile、数据库、受众和密钥的受信任运维终端运行签发命令。把 `IAM_USER_ID` 设为专用账号的实际 ID。命令标准输出是令牌，将其交给受控的秘密存储，不要复制到共享日志、命令参数或版本库。

```bash
uv run --directory server python -m app.modules.mcp.interface.issue_token --user-id "$IAM_USER_ID" --minutes 15
```

### 客户端调用

使用官方 Python SDK 的客户端示例。`MCP_ENDPOINT` 与服务端配置一致，`MCP_TOKEN` 从受控客户端自己的凭证存储取出：

```python
import asyncio
import os

import httpx2
from mcp import Client
from mcp.client.streamable_http import streamable_http_client


async def main() -> None:
    endpoint = os.environ["MCP_ENDPOINT"]
    token = os.environ["MCP_TOKEN"]
    async with httpx2.AsyncClient(headers={"Authorization": f"Bearer {token}"}) as http:
        async with Client(streamable_http_client(endpoint, http_client=http)) as client:
            print(client.protocol_version)
            print([tool.name for tool in (await client.list_tools()).tools])
            reply = await client.call_tool("iam_list_roles", {"limit": 1, "sort": "id"})
            if reply.is_error:
                raise RuntimeError("MCP 工具执行失败")
            print(reply.structured_content)


asyncio.run(main())
```

### 接入第二个业务工具

在业务模块的 `interface/mcp_tools.py` 中，选择一个既有只读应用服务，声明业务权限常量、输入 DTO、明确允许返回的输出 DTO 和处理函数。处理函数在传入的 UoW 上装配仓储，调用应用服务；不要绕过用例，也不要改 MCP 路由。可以参照 `server/app/modules/iam/interface/mcp_tools.py` 的完整样例：

```python
LIST_ROLES = define_read_tool(
    name="iam_list_roles",
    description="按条件筛选、排序并分页查询 IAM 角色。",
    permission=ROLE_READ,
    input_model=RoleListQuery,
    output_model=Page[RolePublic],
    handler=list_roles,
)
```

构造该模块的 `MODULE = Module(...)` 时，把声明加进 `read_tools` 元组，并确认模块在 `modules.enabled` 中。为调用者赋予原业务权限，并验证三个场景：目录可见、调用成功、无权按名直调被拒。如果业务权限不应与原 REST 权限共用，在业务模块声明单独权限并明确授予，不能默认为所有用户开通。

## 实施验收

- [PASS] 最终复验 `pnpm check`：后端 121 项通过，覆盖率 95.33%；前端 42 项通过；Ruff、mypy strict、Biome、TypeScript 均通过。锁文件与安装环境一致，原有依赖版本未变。独立复审未发现阻断。
- [PASS] `pnpm build` 生成静态产物。Rollup 对第三方 Zod 注释发出提示，未阻断构建。
- [PASS] 在 Windows 上用 Uvicorn 监听随机环回端口，以独立临时 SQLite 启动应用：无凭证请求为 `401`，`/mcp/` 为 `404`，REST 健康接口正常，`/roles` 深链返回实际构建的 `index.html`。通过签发 CLI 获得专用令牌后，官方客户端协商到 `2026-07-28`，发现并调用 `iam_list_roles`。真实迁移后 JSONL 仍记录调用者 ID、工具名、结果与耗时，未记录测试令牌或工具参数。烟测实例已退出，未接触开发或生产数据。
- [PASS] 回归覆盖同 ID 账号重建或换密后拒绝旧令牌、停用与撤权、REST 和 MCP 凭证隔离、严格 JSON 入参及公开出参、版本边界、日志脱敏、限流，以及无需改路由接入第二个模块。
- [SKIP] 未部署公网；未验收第三方 OAuth、旧协议客户端、生产反代和 PostgreSQL 链路。重启时新建应用实例，不复用已退出 lifespan 的同一个 FastAPI 对象。

## 停用与凭证轮换

- **只停 MCP：** 从 `APP_MODULES__ENABLED` 移除 `mcp`，保留现有模块并重启。确认 `/mcp` 返回 `404` 且原 API 健康检查仍正常。无需回滚数据库迁移。
- **停用一个调用者：** 停用专用 IAM 账号，或移除其对应权限。后续请求重新检查权限，不必等待令牌到期。如果要让某账号现存凭证永久失效，再更新该账号的密码；仅暂停账号后重新启用，未过期凭证并不会自动作废。
- **紧急轮换全量令牌：** 替换 MCP 签发密钥，重启各实例，再为有权的接入方签发新令牌。旧 MCP 令牌会失效，网站 REST 登录密钥不受影响。

## 官方依据与范围

- [协议版本](https://modelcontextprotocol.io/specification/versioning)；[Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)；[SDK 发行版本](https://github.com/modelcontextprotocol/python-sdk/releases/tag/v2.3.0)。
- 专用凭证方式只用于受控客户端，不宣称支持通用客户端的 OAuth 发现与授权流程。若后续对接第三方 OAuth，在入口替换凭证验证，复用既有 IAM、工具目录和用例，不改工具契约。
- 只读由被发布的应用用例保证；登记工具时不要传入会修改数据的处理器。未来需要写工具时，按用例补齐业务授权、确认、幂等和可审计结果，再另行开放。上传、下载和长任务按实际需求设计专门契约，不做通用 HTTP 透传工具。
