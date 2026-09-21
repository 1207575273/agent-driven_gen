"""依赖装配: uow -> repository -> service, 路由只声明 ``OrderServiceDep``。"""

from typing import Annotated

from fastapi import Depends

from app.modules.orders.application.service import OrderService
from app.modules.orders.infrastructure.repository import SqlAlchemyOrderRepository
from app.platform.uow import UowDep


def get_order_service(uow: UowDep) -> OrderService:
    return OrderService(SqlAlchemyOrderRepository(uow.session), uow)


OrderServiceDep = Annotated[OrderService, Depends(get_order_service)]
