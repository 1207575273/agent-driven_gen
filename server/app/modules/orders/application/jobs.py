"""orders 定时任务: 请求作用域之外, 自建 UnitOfWork 再经应用服务访问数据。"""

import structlog
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.modules.orders.application.service import OrderService
from app.modules.orders.infrastructure.repository import SqlAlchemyOrderRepository
from app.platform.uow import UnitOfWork

logger = structlog.get_logger()

ORDER_COUNT_JOB_ID = "orders.log_order_count"
ORDER_COUNT_INTERVAL_SECONDS = 60


async def log_order_count() -> None:
    """示例 job: 周期性记录当前订单总数。"""
    async with UnitOfWork() as uow:
        service = OrderService(SqlAlchemyOrderRepository(uow.session), uow)
        total = await service.count()
    logger.info("orders.scheduled_count", total=total)


def register_jobs(scheduler: AsyncIOScheduler) -> None:
    scheduler.add_job(
        log_order_count,
        trigger="interval",
        seconds=ORDER_COUNT_INTERVAL_SECONDS,
        id=ORDER_COUNT_JOB_ID,
        replace_existing=True,
        max_instances=1,  # 上一轮没跑完就跳过本轮
        coalesce=True,  # 错过多次只补跑一次
    )
