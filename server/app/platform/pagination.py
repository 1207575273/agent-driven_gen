"""通用分页信封: 列表接口统一出参形态 ``Page[XxxPublic]``。"""

from pydantic import BaseModel, ConfigDict

DEFAULT_PAGE_LIMIT = 20
MAX_PAGE_LIMIT = 100


class Page[T](BaseModel):
    model_config = ConfigDict(from_attributes=True)

    items: list[T]
    total: int  # 满足条件的总条数(与分页无关)
    limit: int
    offset: int
