"""iam 领域模型: User / Role / RolePermission, 以及用户-角色关联表。

RBAC 三段式: 用户 -> 角色 -> 权限码。权限码是字符串(``resource:action``), 由各模块在代码里声明,
不单独建表(目录来自代码, 见 application/permission_service.py); 角色只存自己绑定了哪些码。
``*`` 是通配, 绑了它的角色拥有全部权限。

**0 物理外键**: 关联只在 ORM 层用 ``foreign()`` 声明(查询、加载、级联照常可用), 数据库不建 FK 约束。
所有写操作都经应用服务, 完整性由代码路径保证; 关联列必须建索引; 删父记录前应用层显式检查子记录。
"""

from sqlalchemy import Boolean, Column, Integer, String, Table
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.modules.iam.domain.exceptions import SystemRoleError
from app.modules.iam.domain.permissions import ALL_PERMISSIONS
from app.platform.db import Base, TimestampMixin

USERNAME_MAX_LENGTH = 64
DISPLAY_NAME_MAX_LENGTH = 100
ROLE_CODE_MAX_LENGTH = 64
ROLE_NAME_MAX_LENGTH = 100
DESCRIPTION_MAX_LENGTH = 500
PERMISSION_CODE_MAX_LENGTH = 100
PASSWORD_HASH_MAX_LENGTH = 255

user_roles = Table(
    "user_roles",
    Base.metadata,
    Column("user_id", Integer, primary_key=True),
    Column("role_id", Integer, primary_key=True, index=True),
)


class RolePermission(Base):
    """角色绑定的一条权限码; 生命周期随 Role(ORM 级联删除)。"""

    __tablename__ = "role_permissions"

    role_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    permission_code: Mapped[str] = mapped_column(String(PERMISSION_CODE_MAX_LENGTH), primary_key=True)


class Role(Base, TimestampMixin):
    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(ROLE_CODE_MAX_LENGTH), unique=True)
    name: Mapped[str] = mapped_column(String(ROLE_NAME_MAX_LENGTH))
    description: Mapped[str | None] = mapped_column(String(DESCRIPTION_MAX_LENGTH), default=None)
    # 系统角色由种子迁移创建, 不可删除(可改名、可调权限)
    is_system: Mapped[bool] = mapped_column(Boolean, default=False)
    permissions: Mapped[list[RolePermission]] = relationship(
        primaryjoin="Role.id == foreign(RolePermission.role_id)",
        cascade="all, delete-orphan",
        lazy="selectin",
        order_by=RolePermission.permission_code,
    )

    @classmethod
    def create(cls, code: str, name: str, description: str | None = None, *, is_system: bool = False) -> "Role":
        return cls(code=code, name=name, description=description, is_system=is_system, permissions=[])

    @property
    def permission_codes(self) -> list[str]:
        return [item.permission_code for item in self.permissions]

    def set_permissions(self, codes: list[str]) -> None:
        """整体替换绑定的权限码(去重、保序)。"""
        unique = list(dict.fromkeys(codes))
        self.permissions = [RolePermission(permission_code=code) for code in unique]

    def grants(self, code: str) -> bool:
        return any(item.permission_code in (ALL_PERMISSIONS, code) for item in self.permissions)

    def ensure_deletable(self, holder_count: int) -> None:
        """系统角色不可删; 仍有用户持有的角色不可删(0 外键, 由这里而不是数据库守)。"""
        if self.is_system:
            raise SystemRoleError(f"system role {self.code!r} cannot be deleted")
        if holder_count > 0:
            raise SystemRoleError(f"role {self.code!r} is still assigned to {holder_count} user(s)")


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(USERNAME_MAX_LENGTH), unique=True)
    display_name: Mapped[str] = mapped_column(String(DISPLAY_NAME_MAX_LENGTH))
    password_hash: Mapped[str] = mapped_column(String(PASSWORD_HASH_MAX_LENGTH))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # 删除 User 时 ORM 自动清掉 user_roles 里的关联行(多对多 secondary 的标准行为)
    roles: Mapped[list[Role]] = relationship(
        secondary=user_roles,
        primaryjoin="User.id == foreign(user_roles.c.user_id)",
        secondaryjoin="Role.id == foreign(user_roles.c.role_id)",
        lazy="selectin",
        order_by=Role.code,
    )

    @classmethod
    def create(cls, username: str, display_name: str, password_hash: str) -> "User":
        return cls(username=username, display_name=display_name, password_hash=password_hash, is_active=True, roles=[])

    def rename(self, display_name: str) -> None:
        self.display_name = display_name

    def set_password_hash(self, password_hash: str) -> None:
        self.password_hash = password_hash

    def activate(self) -> None:
        self.is_active = True

    def deactivate(self) -> None:
        self.is_active = False

    def assign_roles(self, roles: list[Role]) -> None:
        self.roles = list(roles)

    @property
    def role_codes(self) -> list[str]:
        return [role.code for role in self.roles]

    @property
    def permission_codes(self) -> list[str]:
        """所有角色权限码的并集(去重、保序), 供 /auth/me 展示。"""
        codes: dict[str, None] = {}
        for role in self.roles:
            for code in role.permission_codes:
                codes[code] = None
        return list(codes)

    def has_permission(self, code: str) -> bool:
        return any(role.grants(code) for role in self.roles)

    def has_permissions(self, codes: tuple[str, ...]) -> bool:
        return all(self.has_permission(code) for code in codes)
