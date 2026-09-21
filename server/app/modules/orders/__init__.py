"""orders 模块: 基座参考实现, 展示四层 + 核心建模 + 状态流转的完整写法。

- domain/          实体(Order + OrderLine)、领域异常、仓储接口(Protocol)
- application/     用例服务(OrderService)、DTO(schemas)、定时任务
- infrastructure/  仓储的 SQLAlchemy 实现
- interface/       FastAPI 路由 + 依赖装配
依赖方向只能向内: interface -> application -> domain <- infrastructure。
"""

from app.modules.orders.application.jobs import register_jobs
from app.modules.orders.interface.router import router
from app.platform.module import Module

MODULE = Module(name="orders", prefix="/orders", router=router, register_jobs=register_jobs)
