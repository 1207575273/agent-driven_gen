"""iam 自己的权限码目录与系统角色编码(单一事实源, 种子迁移与守卫都引用这里)。"""

from app.platform.module import PermissionDef

ALL_PERMISSIONS = "*"

USER_READ = "user:read"
USER_WRITE = "user:write"
ROLE_READ = "role:read"
ROLE_WRITE = "role:write"

PERMISSIONS: tuple[PermissionDef, ...] = (
    PermissionDef(ALL_PERMISSIONS, "全部权限(平台管理员)"),
    PermissionDef(USER_READ, "查看用户"),
    PermissionDef(USER_WRITE, "新建 / 修改 / 停用用户, 分配角色"),
    PermissionDef(ROLE_READ, "查看角色与权限目录"),
    PermissionDef(ROLE_WRITE, "新建 / 修改 / 删除角色, 绑定权限"),
)

# 系统角色: 种子迁移创建, 不可删除
ROLE_PLATFORM_ADMIN = "platform_admin"
ROLE_MEMBER = "member"
