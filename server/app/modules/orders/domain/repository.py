"""仓储接口(Protocol): 领域层声明"需要什么数据访问", 实现放 infrastructure/。

应用服务只依赖这个接口 -> 单测用内存实现替身, 不起数据库。
仓储只 flush 不 commit, 事务边界在 UnitOfWork。
"""

from collections.abc import Sequence
from typing import Protocol

from app.modules.orders.domain.model import Order


class OrderRepository(Protocol):
    async def add(self, order: Order) -> None: ...

    async def get(self, order_id: int) -> Order | None: ...

    async def list(self, limit: int, offset: int) -> Sequence[Order]: ...

    async def count(self) -> int: ...

    async def remove(self, order: Order) -> None: ...
