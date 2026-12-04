"""模块显式发布的只读用例, 输入输出模型同时提供参数校验和工具契约。"""

from __future__ import annotations

import json
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import TYPE_CHECKING

from pydantic import BaseModel, TypeAdapter

from app.platform.config import ConfigError

if TYPE_CHECKING:
    from app.platform.uow import UnitOfWork


@dataclass(frozen=True)
class ReadTool:
    name: str
    description: str
    permission: str
    input_model: type[BaseModel]
    output_model: type[BaseModel]
    invoke_json: Callable[[UnitOfWork, dict[str, object]], Awaitable[str]]


def define_read_tool[Input: BaseModel, Output: BaseModel](
    *,
    name: str,
    description: str,
    permission: str,
    input_model: type[Input],
    output_model: type[Output],
    handler: Callable[[UnitOfWork, Input], Awaitable[Output]],
) -> ReadTool:
    if input_model.model_json_schema().get("type") != "object":
        raise ConfigError(f"工具 {name!r} 的输入根模型必须是 JSON 对象")
    if output_model.model_json_schema(mode="serialization").get("type") != "object":
        raise ConfigError(f"工具 {name!r} 的输出根模型必须是 JSON 对象")
    output = TypeAdapter(output_model)

    async def invoke_json(uow: UnitOfWork, arguments: dict[str, object]) -> str:
        query = input_model.model_validate_json(json.dumps(arguments), strict=True)
        result = output.validate_python(await handler(uow, query))
        # 按声明的公开 DTO 投影, 避免子类的内部字段进入任一响应表示。
        return output.dump_json(result, by_alias=True, warnings="error").decode()

    return ReadTool(name, description, permission, input_model, output_model, invoke_json)
