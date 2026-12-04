"""模块注册表: 代码登记"有哪些"模块(AVAILABLE), 配置决定"开哪些"(modules.enabled)。

- import 模块包即完成 ORM 表注册(Base.metadata), 与是否启用无关, 迁移始终看到全部表。
- 路由与定时任务只挂 ``settings.modules.enabled`` 里列出的模块, 顺序即挂载顺序。
- 配置写了未登记的名字, 启动即抛 ConfigError, 不静默跳过。
- ``node scripts/new-module.mjs <name>`` 会自动在 AVAILABLE 与 application.yaml 两处登记。
"""

from collections.abc import Mapping, Sequence

from app.modules.iam import MODULE as IAM
from app.modules.mcp import MODULE as MCP
from app.platform.config import ConfigError, settings
from app.platform.module import Module

AVAILABLE: dict[str, Module] = {IAM.name: IAM, MCP.name: MCP}


def resolve_enabled(names: Sequence[str], available: Mapping[str, Module] = AVAILABLE) -> tuple[Module, ...]:
    unknown = [name for name in names if name not in available]
    if unknown:
        raise ConfigError(f"modules.enabled 含未登记的模块 {unknown}, 可用: {sorted(available)}")
    return tuple(available[name] for name in names)


MODULES: tuple[Module, ...] = resolve_enabled(settings.modules.enabled)
