"""orders 路由(薄控制器)。

只用 GET / POST: 更新与状态流转、删除都走 POST 子路径, 不用 PATCH/PUT/DELETE。
列表用 GET query 分页(limit/offset)。异常不在这里处理, 由平台层全局处理器映射。
"""

from fastapi import APIRouter, Query, status

from app.modules.orders.application.schemas import OrderCreate, OrderPublic, OrderUpdate
from app.modules.orders.interface.deps import OrderServiceDep
from app.platform.pagination import DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT, Page

router = APIRouter()


@router.post("", response_model=OrderPublic, status_code=status.HTTP_201_CREATED)
async def create_order(payload: OrderCreate, service: OrderServiceDep) -> OrderPublic:
    return await service.create(payload)


@router.get("", response_model=Page[OrderPublic])
async def list_orders(
    service: OrderServiceDep,
    limit: int = Query(DEFAULT_PAGE_LIMIT, ge=1, le=MAX_PAGE_LIMIT),
    offset: int = Query(0, ge=0),
) -> Page[OrderPublic]:
    return await service.list_page(limit, offset)


@router.get("/{order_id}", response_model=OrderPublic)
async def get_order(order_id: int, service: OrderServiceDep) -> OrderPublic:
    return await service.get(order_id)


@router.post("/{order_id}/update", response_model=OrderPublic)
async def update_order(order_id: int, payload: OrderUpdate, service: OrderServiceDep) -> OrderPublic:
    return await service.update(order_id, payload)


@router.post("/{order_id}/confirm", response_model=OrderPublic)
async def confirm_order(order_id: int, service: OrderServiceDep) -> OrderPublic:
    return await service.confirm(order_id)


@router.post("/{order_id}/cancel", response_model=OrderPublic)
async def cancel_order(order_id: int, service: OrderServiceDep) -> OrderPublic:
    return await service.cancel(order_id)


@router.post("/{order_id}/delete")
async def delete_order(order_id: int, service: OrderServiceDep) -> dict[str, bool]:
    await service.delete(order_id)
    return {"success": True}
