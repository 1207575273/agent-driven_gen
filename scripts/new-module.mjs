#!/usr/bin/env node
// 生成一个新的业务模块骨架(后端四层 + 测试 + 前端 feature 目录), 并登记到 registry。
//
// 用法: node scripts/new-module.mjs <module_name> [EntityName]
//   module_name: snake_case, 如 tickets / work_items(同时作为 URL 前缀 /tickets)
//   EntityName : PascalCase 单数实体名, 默认由 module_name 推导(tickets -> Ticket)
//
// 生成后的收尾动作(脚本最后会再提示一遍):
//   1. 改 domain/model.py 里的字段(默认只有 name / description)
//   2. cd server && uv run alembic revision --autogenerate -m "add <module_name>"
//   3. pnpm gen:api 同步前端契约, 再补前端页面
//   4. pnpm check

import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [, , moduleName, entityArg] = process.argv;

if (!moduleName || !/^[a-z][a-z0-9_]*$/.test(moduleName)) {
  console.error("[new-module] 用法: node scripts/new-module.mjs <module_name(snake_case)> [EntityName]");
  process.exit(1);
}

const singular = moduleName.endsWith("s") ? moduleName.slice(0, -1) : moduleName;
const entity = entityArg ?? singular.split("_").map((s) => s[0].toUpperCase() + s.slice(1)).join("");
const entitySnake = entity.replace(/[A-Z]/g, (c, i) => (i === 0 ? c : `_${c}`).toLowerCase());
// 大写别名: registry 里的 import 别名, 以及权限码常量前缀(TICKETS_READ)
const alias = moduleName.toUpperCase();
const table = moduleName;
const serverDir = path.join(ROOT, "server", "app", "modules", moduleName);
const webDir = path.join(ROOT, "web", "src", "features", moduleName);

if (existsSync(serverDir)) {
  console.error(`[new-module] 模块已存在: ${serverDir}`);
  process.exit(1);
}

/** @type {Record<string, string>} */
const backendFiles = {
  "__init__.py": `"""${moduleName} 模块: 四层结构, 依赖只能向内 interface -> application -> domain <- infrastructure。"""

from app.modules.${moduleName}.domain.permissions import PERMISSIONS
from app.modules.${moduleName}.interface.router import router
from app.platform.module import Module

MODULE = Module(name="${moduleName}", prefix="/${moduleName}", router=router, permissions=PERMISSIONS)
`,
  "domain/__init__.py": `"""领域层: 只有业务概念与规则, 不知道 HTTP、不知道 DTO。"""
`,
  "domain/permissions.py": `"""${moduleName} 权限码(resource:action): 在这里声明, 路由用 require_permissions 守卫, 角色在 iam 里绑定。"""

from app.platform.module import PermissionDef

${alias}_READ = "${entitySnake}:read"
${alias}_WRITE = "${entitySnake}:write"

PERMISSIONS: tuple[PermissionDef, ...] = (
    PermissionDef(${alias}_READ, "查看${entity}"),
    PermissionDef(${alias}_WRITE, "新建 / 修改 / 删除${entity}"),
)
`,
  "domain/model.py": `"""${entity} 领域模型: 核心建模, 规则写在实体方法里。"""

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.platform.db import Base, TimestampMixin

NAME_MAX_LENGTH = 100
DESCRIPTION_MAX_LENGTH = 500


class ${entity}(Base, TimestampMixin):
    __tablename__ = "${table}"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(NAME_MAX_LENGTH), index=True)
    description: Mapped[str | None] = mapped_column(String(DESCRIPTION_MAX_LENGTH), default=None)

    @classmethod
    def create(cls, name: str, description: str | None = None) -> "${entity}":
        return cls(name=name, description=description)

    def rename(self, name: str) -> None:
        self.name = name
`,
  "domain/exceptions.py": `"""${moduleName} 领域异常: 继承平台层 DomainError, 全局处理器自动映射为 400 + 错误码。"""

from app.platform.exceptions import DomainError


class ${entity}RuleError(DomainError):
    code = "${entitySnake}_rule_violated"
`,
  "domain/repository.py": `"""仓储接口(Protocol): 实现放 infrastructure/, 应用服务只依赖接口。"""

from collections.abc import Sequence
from typing import Protocol

from app.modules.${moduleName}.application.schemas import ${entity}ListQuery
from app.modules.${moduleName}.domain.model import ${entity}


class ${entity}Repository(Protocol):
    async def add(self, entity: ${entity}) -> None: ...

    async def get(self, entity_id: int) -> ${entity} | None: ...

    async def list(self, query: ${entity}ListQuery) -> Sequence[${entity}]: ...

    async def count(self, query: ${entity}ListQuery) -> int: ...

    async def remove(self, entity: ${entity}) -> None: ...
`,
  "application/__init__.py": `"""应用层: 用例编排 + DTO。"""
`,
  "application/schemas.py": `"""${entity} DTO(传输契约)。"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.modules.${moduleName}.domain.model import DESCRIPTION_MAX_LENGTH, NAME_MAX_LENGTH
from app.platform.pagination import PageQuery

SEARCH_MAX_LENGTH = 100


class ${entity}ListQuery(PageQuery):
    """GET /${moduleName} 的查询参数: q 模糊匹配 name; sort 白名单, 非法值 422。"""

    q: str | None = Field(default=None, max_length=SEARCH_MAX_LENGTH)
    sort: Literal["id", "name", "created_at"] | None = None


class ${entity}Create(BaseModel):
    name: str = Field(min_length=1, max_length=NAME_MAX_LENGTH)
    description: str | None = Field(default=None, max_length=DESCRIPTION_MAX_LENGTH)


class ${entity}Update(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=NAME_MAX_LENGTH)
    description: str | None = Field(default=None, max_length=DESCRIPTION_MAX_LENGTH)


class ${entity}Public(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
    created_at: datetime
    updated_at: datetime
`,
  "application/service.py": `"""${entity} 应用服务: 一个方法 = 一个用例。"""

from app.modules.${moduleName}.application.schemas import (
    ${entity}Create,
    ${entity}ListQuery,
    ${entity}Public,
    ${entity}Update,
)
from app.modules.${moduleName}.domain.model import ${entity}
from app.modules.${moduleName}.domain.repository import ${entity}Repository
from app.platform.exceptions import NotFoundError
from app.platform.pagination import Page
from app.platform.uow import AbstractUnitOfWork

RESOURCE = "${entity}"


class ${entity}Service:
    def __init__(self, repository: ${entity}Repository, uow: AbstractUnitOfWork) -> None:
        self._repository = repository
        self._uow = uow

    async def create(self, payload: ${entity}Create) -> ${entity}Public:
        entity = ${entity}.create(payload.name, payload.description)
        await self._repository.add(entity)
        await self._uow.commit()
        return ${entity}Public.model_validate(entity)

    async def get(self, entity_id: int) -> ${entity}Public:
        return ${entity}Public.model_validate(await self._load(entity_id))

    async def list_page(self, query: ${entity}ListQuery) -> Page[${entity}Public]:
        items = await self._repository.list(query)
        total = await self._repository.count(query)
        return Page(
            items=[${entity}Public.model_validate(e) for e in items],
            total=total,
            limit=query.limit,
            offset=query.offset,
        )

    async def update(self, entity_id: int, payload: ${entity}Update) -> ${entity}Public:
        entity = await self._load(entity_id)
        if payload.name is not None:
            entity.rename(payload.name)
        if payload.description is not None:
            entity.description = payload.description
        await self._uow.commit()
        return ${entity}Public.model_validate(entity)

    async def delete(self, entity_id: int) -> None:
        entity = await self._load(entity_id)
        await self._repository.remove(entity)
        await self._uow.commit()

    async def _load(self, entity_id: int) -> ${entity}:
        entity = await self._repository.get(entity_id)
        if entity is None:
            raise NotFoundError(RESOURCE, entity_id)
        return entity
`,
  "infrastructure/__init__.py": `"""基础设施层: 仓储实现、外部适配器。"""
`,
  "infrastructure/repository.py": `"""${entity}Repository 的 SQLAlchemy 实现: 只 flush 不 commit。"""

from collections.abc import Sequence

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.${moduleName}.application.schemas import ${entity}ListQuery
from app.modules.${moduleName}.domain.model import ${entity}
from app.platform.pagination import SortOrder

_SORT_COLUMNS = {"id": ${entity}.id, "name": ${entity}.name, "created_at": ${entity}.created_at}


def _filters(query: ${entity}ListQuery) -> list[ColumnElement[bool]]:
    conditions: list[ColumnElement[bool]] = []
    if query.q:
        conditions.append(${entity}.name.ilike(f"%{query.q.strip()}%"))
    return conditions


class SqlAlchemy${entity}Repository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def add(self, entity: ${entity}) -> None:
        self._session.add(entity)
        await self._session.flush()

    async def get(self, entity_id: int) -> ${entity} | None:
        return await self._session.get(${entity}, entity_id)

    async def list(self, query: ${entity}ListQuery) -> Sequence[${entity}]:
        column = _SORT_COLUMNS[query.sort or "id"]
        stmt = (
            select(${entity})
            .where(*_filters(query))
            .order_by(column.desc() if query.order is SortOrder.DESC else column.asc(), ${entity}.id)
            .limit(query.limit)
            .offset(query.offset)
        )
        return (await self._session.scalars(stmt)).all()

    async def count(self, query: ${entity}ListQuery) -> int:
        stmt = select(func.count()).select_from(${entity}).where(*_filters(query))
        return int(await self._session.scalar(stmt) or 0)

    async def remove(self, entity: ${entity}) -> None:
        await self._session.delete(entity)
        await self._session.flush()
`,
  "interface/__init__.py": `"""接口层: HTTP 进出口, 薄控制器。"""
`,
  "interface/deps.py": `"""依赖装配: uow -> repository -> service。"""

from typing import Annotated

from fastapi import Depends

from app.modules.${moduleName}.application.service import ${entity}Service
from app.modules.${moduleName}.infrastructure.repository import SqlAlchemy${entity}Repository
from app.platform.uow import UowDep


def get_${entitySnake}_service(uow: UowDep) -> ${entity}Service:
    return ${entity}Service(SqlAlchemy${entity}Repository(uow.session), uow)


${entity}ServiceDep = Annotated[${entity}Service, Depends(get_${entitySnake}_service)]
`,
  "interface/router.py": `"""${moduleName} 路由(薄控制器): 只用 GET / POST, 每条路由都用权限码守卫。"""

from typing import Annotated

from fastapi import APIRouter, Query, status

from app.modules.${moduleName}.application.schemas import (
    ${entity}Create,
    ${entity}ListQuery,
    ${entity}Public,
    ${entity}Update,
)
from app.modules.${moduleName}.domain.permissions import ${alias}_READ, ${alias}_WRITE
from app.modules.${moduleName}.interface.deps import ${entity}ServiceDep
from app.modules.iam.interface.guards import require_permissions
from app.platform.pagination import Page

router = APIRouter()


@router.post(
    "",
    response_model=${entity}Public,
    status_code=status.HTTP_201_CREATED,
    dependencies=[require_permissions(${alias}_WRITE)],
)
async def create_${entitySnake}(payload: ${entity}Create, service: ${entity}ServiceDep) -> ${entity}Public:
    return await service.create(payload)


@router.get("", response_model=Page[${entity}Public], dependencies=[require_permissions(${alias}_READ)])
async def list_${moduleName}(
    params: Annotated[${entity}ListQuery, Query()], service: ${entity}ServiceDep
) -> Page[${entity}Public]:
    """服务端分页 / 过滤 / 排序: ?q=&sort=name&order=desc&limit=&offset="""
    return await service.list_page(params)


@router.get("/{entity_id}", response_model=${entity}Public, dependencies=[require_permissions(${alias}_READ)])
async def get_${entitySnake}(entity_id: int, service: ${entity}ServiceDep) -> ${entity}Public:
    return await service.get(entity_id)


@router.post("/{entity_id}/update", response_model=${entity}Public, dependencies=[require_permissions(${alias}_WRITE)])
async def update_${entitySnake}(entity_id: int, payload: ${entity}Update, service: ${entity}ServiceDep) -> ${entity}Public:
    return await service.update(entity_id, payload)


@router.post("/{entity_id}/delete", dependencies=[require_permissions(${alias}_WRITE)])
async def delete_${entitySnake}(entity_id: int, service: ${entity}ServiceDep) -> dict[str, bool]:
    await service.delete(entity_id)
    return {"success": True}
`,
  "tests/__init__.py": "",
  "tests/test_api.py": `"""${moduleName} 接口集成测试: 真实路由 + 真实仓储 + 内存 SQLite。"""

from httpx import AsyncClient

BASE = "/api/v1/${moduleName}"


async def test_should_create_then_read(admin_client: AsyncClient) -> None:
    created = await admin_client.post(BASE, json={"name": "first"})

    assert created.status_code == 201
    body = created.json()
    assert body["name"] == "first"
    assert (await admin_client.get(f"{BASE}/{body['id']}")).status_code == 200


async def test_should_list_as_page(admin_client: AsyncClient) -> None:
    await admin_client.post(BASE, json={"name": "a"})
    await admin_client.post(BASE, json={"name": "b"})

    body = (await admin_client.get(f"{BASE}?limit=1&offset=0")).json()

    assert body["total"] == 2
    assert len(body["items"]) == 1


async def test_should_update_and_delete_via_post(admin_client: AsyncClient) -> None:
    created = (await admin_client.post(BASE, json={"name": "old"})).json()

    updated = await admin_client.post(f"{BASE}/{created['id']}/update", json={"name": "new"})
    deleted = await admin_client.post(f"{BASE}/{created['id']}/delete")

    assert updated.json()["name"] == "new"
    assert deleted.json() == {"success": True}
    assert (await admin_client.get(f"{BASE}/{created['id']}")).status_code == 404


async def test_should_reject_empty_name(admin_client: AsyncClient) -> None:
    assert (await admin_client.post(BASE, json={"name": ""})).status_code == 422


async def test_should_filter_and_sort_on_server(admin_client: AsyncClient) -> None:
    for name in ("beta", "alpha", "gamma"):
        await admin_client.post(BASE, json={"name": name})

    filtered = (await admin_client.get(f"{BASE}?q=alp")).json()
    sorted_desc = (await admin_client.get(f"{BASE}?sort=name&order=desc&limit=2")).json()

    assert [i["name"] for i in filtered["items"]] == ["alpha"]
    assert [i["name"] for i in sorted_desc["items"]] == ["gamma", "beta"]
    assert sorted_desc["total"] == 3
    assert (await admin_client.get(f"{BASE}?sort=nope")).status_code == 422


async def test_should_require_login_and_permission(client: AsyncClient, member_client: AsyncClient) -> None:
    assert (await client.get(BASE)).status_code == 401
    assert (await member_client.get(BASE)).status_code == 403
`,
};

/** @type {Record<string, string>} */
const webFiles = {
  "api.ts": `// ${moduleName} 接口调用: 类型全部来自生成的契约(src/client/schema.d.ts), 不手写。
// 后端新增模块后先跑 pnpm gen:api, 否则下面的路径在类型上不存在。
import { type Schemas, api, unwrap } from "@/lib/api";

export type ${entity} = Schemas["${entity}Public"];
export type ${entity}Create = Schemas["${entity}Create"];
export type ${entity}Update = Schemas["${entity}Update"];
export type ${entity}Page = Schemas["Page_${entity}Public_"];

export interface ListParams {
  limit: number;
  offset: number;
  q?: string;
  sort?: "id" | "name" | "created_at";
  order?: "asc" | "desc";
}

// 更新 / 删除都走 POST 子路径, 与后端"只用 GET / POST"约定一致。
export const ${moduleName}Api = {
  list: async (params: ListParams): Promise<${entity}Page> =>
    unwrap(await api.GET("/api/v1/${moduleName}", { params: { query: params } })),
  get: async (id: number): Promise<${entity}> =>
    unwrap(await api.GET("/api/v1/${moduleName}/{entity_id}", { params: { path: { entity_id: id } } })),
  create: async (body: ${entity}Create): Promise<${entity}> =>
    unwrap(await api.POST("/api/v1/${moduleName}", { body })),
  update: async (id: number, body: ${entity}Update): Promise<${entity}> =>
    unwrap(
      await api.POST("/api/v1/${moduleName}/{entity_id}/update", {
        params: { path: { entity_id: id } },
        body,
      }),
    ),
  remove: async (id: number): Promise<{ [key: string]: boolean }> =>
    unwrap(
      await api.POST("/api/v1/${moduleName}/{entity_id}/delete", { params: { path: { entity_id: id } } }),
    ),
};
`,
  "hooks.ts": `// ${moduleName} React Query hooks: 服务端数据只走这里, 组件不直接 fetch。
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ListParams, ${moduleName}Api } from "./api";

const QUERY_KEY = "${moduleName}";

export function use${entity}List(params: ListParams) {
  return useQuery({
    queryKey: [QUERY_KEY, params],
    queryFn: () => ${moduleName}Api.list(params),
    placeholderData: keepPreviousData,
  });
}

export function use${entity}Mutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
  };
  return {
    create: useMutation({ mutationFn: ${moduleName}Api.create, onSuccess: invalidate }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: number; body: Parameters<typeof ${moduleName}Api.update>[1] }) =>
        ${moduleName}Api.update(id, body),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: ${moduleName}Api.remove, onSuccess: invalidate }),
  };
}
`,
};

function writeAll(baseDir, files) {
  for (const [relative, content] of Object.entries(files)) {
    const target = path.join(baseDir, relative);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content, "utf8");
    console.log(`[new-module] + ${path.relative(ROOT, target)}`);
  }
}

writeAll(serverDir, backendFiles);
// 生成物过一遍 ruff(import 顺序随模块名而变, 长行换行), 保证 pnpm check 直接绿
// 先 format(长行换行)再 check --fix(import 排序), 最后再 format 一次收尾
for (const cmd of ["ruff format -q", "ruff check --fix -q", "ruff format -q"]) {
  execSync(`uv run ${cmd} app/modules/${moduleName}`, { cwd: path.join(ROOT, "server"), stdio: "inherit" });
}
writeAll(webDir, webFiles);

// 登记到 registry.py 的 AVAILABLE(代码里"有哪些"), 再登记到 application.yaml 的 modules.enabled("开哪些")
const registryPath = path.join(ROOT, "server", "app", "modules", "registry.py");
let registry = readFileSync(registryPath, "utf8");
// 跟随文件既有换行风格, 避免混入不同 EOL 触发 ruff format
const eol = registry.includes("\r\n") ? "\r\n" : "\n";
// import 块: 收齐所有模块 import, 加上新的, 按字母序重排(ruff isort 会检查顺序)
const importPattern = /^from app\.modules\.\w+ import MODULE as \w+\r?\n/gm;
const moduleImports = (registry.match(importPattern) ?? []).map((line) => line.trimEnd());
moduleImports.push(`from app.modules.${moduleName} import MODULE as ${alias}`);
moduleImports.sort();
registry = registry.replace(importPattern, "");
registry = registry.replace("from app.platform.config", `${moduleImports.join(eol)}${eol}from app.platform.config`);
// AVAILABLE 字典: 始终写成多行 + 尾逗号(ruff format 保留这种形态, 不会因为变长而改排版)
registry = registry.replace(/AVAILABLE: dict\[str, Module\] = \{([\s\S]*?)\}/, (_, inner) => {
  const entries = inner
    .split(/[,\r\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  entries.push(`${alias}.name: ${alias}`);
  return `AVAILABLE: dict[str, Module] = {${eol}${entries.map((e) => `    ${e},`).join(eol)}${eol}}`;
});
writeFileSync(registryPath, registry, "utf8");
console.log(`[new-module] ~ server/app/modules/registry.py (AVAILABLE 登记 ${alias})`);

const configPath = path.join(ROOT, "server", "config", "application.yaml");
const configLines = readFileSync(configPath, "utf8").split(/\r?\n/);
const modulesIndex = configLines.findIndex((line) => /^modules:\s*$/.test(line));
const enabledIndex = configLines.findIndex(
  (line, index) => index > modulesIndex && /^\s+enabled:\s*\[/.test(line),
);
if (modulesIndex < 0 || enabledIndex < 0) {
  console.error("[new-module] application.yaml 里找不到 modules.enabled, 请手工加上");
  process.exit(1);
}
configLines[enabledIndex] = configLines[enabledIndex].replace(/\[([^\]]*)\]/, (_, inner) => {
  const names = inner
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  names.push(moduleName);
  return `[${names.join(", ")}]`;
});
writeFileSync(configPath, configLines.join("\n"), "utf8");
console.log(`[new-module] ~ server/config/application.yaml (modules.enabled 加入 ${moduleName})`);

console.log(`
[new-module] [PASS] 模块 ${moduleName} 已生成。接下来:
  1. 改 server/app/modules/${moduleName}/domain/model.py 的字段(默认 name / description)
  2. cd server && uv run alembic revision --autogenerate -m "add ${moduleName}"
  3. pnpm gen:api   # 同步前端契约, 再在 web/src/features/${moduleName}/ 补页面并挂路由
  4. pnpm check
`);
