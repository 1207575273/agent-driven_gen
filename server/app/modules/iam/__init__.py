"""iam 模块(Identity and Access Management): 用户 / 角色 / 权限码 / 登录令牌 / 权限守卫。

任何业务系统都要用的 RBAC 基座:
- 权限码由各模块用 ``PermissionDef("resource:action", ...)`` 自己声明, iam 汇总成目录;
- 角色绑定权限码(``*`` = 全部权限, 平台管理员专用), 用户绑定角色;
- 路由用 ``require_permissions("user:read")`` 守卫(见 interface/guards.py), 其他模块直接 import 使用;
- 种子迁移创建 ``platform_admin`` / ``member`` 两个系统角色和初始管理员账号。
"""

from app.modules.iam.domain.permissions import PERMISSIONS
from app.modules.iam.interface.mcp_tools import LIST_ROLES
from app.modules.iam.interface.router import router
from app.platform.module import Module

MODULE = Module(name="iam", prefix="", router=router, permissions=PERMISSIONS, read_tools=(LIST_ROLES,))
