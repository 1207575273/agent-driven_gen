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

from app.modules.${moduleName}.interface.router import router
from app.platform.module import Module

MODULE = Module(name="${moduleName}", prefix="/${moduleName}", router=router)
`,
  "domain/__init__.py": `"""领域层: 只有业务概念与规则, 不知道 HTTP、不知道 DTO。"""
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

from app.modules.${moduleName}.domain.model import ${entity}


class ${entity}Repository(Protocol):
    async def add(self, entity: ${entity}) -> None: ...

    async def get(self, entity_id: int) -> ${entity} | None: ...

    async def list(self, limit: int, offset: int) -> Sequence[${entity}]: ...

    async def count(self) -> int: ...

    async def remove(self, entity: ${entity}) -> None: ...
`,
  "application/__init__.py": `"""应用层: 用例编排 + DTO。"""
`,
  "application/schemas.py": `"""${entity} DTO(传输契约)。"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.modules.${moduleName}.domain.model import DESCRIPTION_MAX_LENGTH, NAME_MAX_LENGTH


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

from app.modules.${moduleName}.application.schemas import ${entity}Create, ${entity}Public, ${entity}Update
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

    async def list_page(self, limit: int, offset: int) -> Page[${entity}Public]:
        items = await self._repository.list(limit, offset)
        total = await self._repository.count()
        return Page(items=[${entity}Public.model_validate(e) for e in items], total=total, limit=limit, offset=offset)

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

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.${moduleName}.domain.model import ${entity}


class SqlAlchemy${entity}Repository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def add(self, entity: ${entity}) -> None:
        self._session.add(entity)
        await self._session.flush()

    async def get(self, entity_id: int) -> ${entity} | None:
        return await self._session.get(${entity}, entity_id)

    async def list(self, limit: int, offset: int) -> Sequence[${entity}]:
        result = await self._session.scalars(select(${entity}).order_by(${entity}.id).limit(limit).offset(offset))
        return result.all()

    async def count(self) -> int:
        result = await self._session.scalar(select(func.count()).select_from(${entity}))
        return int(result or 0)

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
  "interface/router.py": `"""${moduleName} 路由(薄控制器): 只用 GET / POST。"""

from fastapi import APIRouter, Query, status

from app.modules.${moduleName}.application.schemas import ${entity}Create, ${entity}Public, ${entity}Update
from app.modules.${moduleName}.interface.deps import ${entity}ServiceDep
from app.platform.pagination import DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT, Page

router = APIRouter()


@router.post("", response_model=${entity}Public, status_code=status.HTTP_201_CREATED)
async def create_${entitySnake}(payload: ${entity}Create, service: ${entity}ServiceDep) -> ${entity}Public:
    return await service.create(payload)


@router.get("", response_model=Page[${entity}Public])
async def list_${moduleName}(
    service: ${entity}ServiceDep,
    limit: int = Query(DEFAULT_PAGE_LIMIT, ge=1, le=MAX_PAGE_LIMIT),
    offset: int = Query(0, ge=0),
) -> Page[${entity}Public]:
    return await service.list_page(limit, offset)


@router.get("/{entity_id}", response_model=${entity}Public)
async def get_${entitySnake}(entity_id: int, service: ${entity}ServiceDep) -> ${entity}Public:
    return await service.get(entity_id)


@router.post("/{entity_id}/update", response_model=${entity}Public)
async def update_${entitySnake}(entity_id: int, payload: ${entity}Update, service: ${entity}ServiceDep) -> ${entity}Public:
    return await service.update(entity_id, payload)


@router.post("/{entity_id}/delete")
async def delete_${entitySnake}(entity_id: int, service: ${entity}ServiceDep) -> dict[str, bool]:
    await service.delete(entity_id)
    return {"success": True}
`,
  "tests/__init__.py": "",
  "tests/test_api.py": `"""${moduleName} 接口集成测试: 真实路由 + 真实仓储 + 内存 SQLite。"""

from httpx import AsyncClient

BASE = "/api/v1/${moduleName}"


async def test_should_create_then_read(client: AsyncClient) -> None:
    created = await client.post(BASE, json={"name": "first"})

    assert created.status_code == 201
    body = created.json()
    assert body["name"] == "first"
    assert (await client.get(f"{BASE}/{body['id']}")).status_code == 200


async def test_should_list_as_page(client: AsyncClient) -> None:
    await client.post(BASE, json={"name": "a"})
    await client.post(BASE, json={"name": "b"})

    body = (await client.get(f"{BASE}?limit=1&offset=0")).json()

    assert body["total"] == 2
    assert len(body["items"]) == 1


async def test_should_update_and_delete_via_post(client: AsyncClient) -> None:
    created = (await client.post(BASE, json={"name": "old"})).json()

    updated = await client.post(f"{BASE}/{created['id']}/update", json={"name": "new"})
    deleted = await client.post(f"{BASE}/{created['id']}/delete")

    assert updated.json()["name"] == "new"
    assert deleted.json() == {"success": True}
    assert (await client.get(f"{BASE}/{created['id']}")).status_code == 404


async def test_should_reject_empty_name(client: AsyncClient) -> None:
    assert (await client.post(BASE, json={"name": ""})).status_code == 422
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
writeAll(webDir, webFiles);

// 登记到 registry.py: 加 import 行, 并把 MODULE 追加进 MODULES 元组
const registryPath = path.join(ROOT, "server", "app", "modules", "registry.py");
let registry = readFileSync(registryPath, "utf8");
const alias = moduleName.toUpperCase();
// 跟随文件既有换行风格, 避免混入不同 EOL 触发 ruff format
const eol = registry.includes("\r\n") ? "\r\n" : "\n";
registry = registry.replace(
  "from app.platform.module import Module",
  `from app.modules.${moduleName} import MODULE as ${alias}${eol}from app.platform.module import Module`,
);
registry = registry.replace(/MODULES: tuple\[Module, \.\.\.\] = \(([^)]*)\)/, (_, inner) => {
  const items = inner
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  items.push(alias);
  // 单元素元组必须带尾逗号, 多元素时 ruff format 会去掉尾逗号, 这里直接按它的口味生成
  const inner2 = items.length === 1 ? `${items[0]},` : items.join(", ");
  return `MODULES: tuple[Module, ...] = (${inner2})`;
});
writeFileSync(registryPath, registry, "utf8");
console.log(`[new-module] ~ server/app/modules/registry.py (登记 ${alias})`);

console.log(`
[new-module] [PASS] 模块 ${moduleName} 已生成。接下来:
  1. 改 server/app/modules/${moduleName}/domain/model.py 的字段(默认 name / description)
  2. cd server && uv run alembic revision --autogenerate -m "add ${moduleName}"
  3. pnpm gen:api   # 同步前端契约, 再在 web/src/features/${moduleName}/ 补页面并挂路由
  4. pnpm check
`);
