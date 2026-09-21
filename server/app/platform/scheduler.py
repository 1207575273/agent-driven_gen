"""进程内定时任务(APScheduler AsyncIOScheduler)。

与"单进程同源"一致: 不另起 worker / 系统 cron, 随 FastAPI lifespan 起停, 复用同一个事件循环。
各模块通过 ``Module.register_jobs(scheduler)`` 登记自己的 job(见 platform/module.py)。

约束:
- **多实例会重复触发**: 上多副本时需换持久 jobstore + 分布式锁, 或改用外部调度器。
- **job 在请求作用域外**: 用 ``async with UnitOfWork() as uow`` 自建工作单元, 再经应用服务访问数据。
"""

from apscheduler.schedulers.asyncio import AsyncIOScheduler

scheduler = AsyncIOScheduler()
