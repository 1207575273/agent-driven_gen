"""列表查询与分页信封(平台层)。

- ``PageQuery``: 所有列表接口的查询参数基类(分页 + 排序), 模块继承后加自己的过滤字段,
  路由里写 ``params: Annotated[UserListQuery, Query()]`` 即可整体从 query string 解析。
- ``sort`` 用 ``Literal`` 白名单声明可排序字段, 非法值由 FastAPI 直接 422, 仓储无需再校验。
- ``Page[T]``: 统一出参形态 ``{items, total, limit, offset}``。
"""

from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field

DEFAULT_PAGE_LIMIT = 20
MAX_PAGE_LIMIT = 100


class SortOrder(StrEnum):
    ASC = "asc"
    DESC = "desc"


class PageQuery(BaseModel):
    """分页 + 排序。子类覆盖 ``sort`` 为 ``Literal[...] | None`` 声明本模块可排序字段。"""

    model_config = ConfigDict(extra="forbid")

    limit: int = Field(DEFAULT_PAGE_LIMIT, ge=1, le=MAX_PAGE_LIMIT)
    offset: int = Field(0, ge=0)
    sort: str | None = None
    order: SortOrder = SortOrder.ASC


class Page[T](BaseModel):
    model_config = ConfigDict(from_attributes=True)

    items: list[T]
    total: int  # 满足过滤条件的总条数(与分页无关)
    limit: int
    offset: int
