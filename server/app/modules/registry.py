"""模块注册表: 一处列出启用的业务模块。

import 模块包即完成 ORM 表注册(Base.metadata); 路由与定时任务由 api.py / main.py 按这里的顺序挂载。
新增模块: ``node scripts/new-module.mjs <name>`` 会自动在此登记; 手工加模块时照样式加一行。
"""

from app.modules.orders import MODULE as ORDERS
from app.platform.module import Module

MODULES: tuple[Module, ...] = (ORDERS,)
