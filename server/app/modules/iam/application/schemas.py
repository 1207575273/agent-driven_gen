"""iam DTO(传输契约)。密码只进不出: 任何出参都不含 password_hash。"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.modules.iam.domain.model import (
    DESCRIPTION_MAX_LENGTH,
    DISPLAY_NAME_MAX_LENGTH,
    ROLE_CODE_MAX_LENGTH,
    ROLE_NAME_MAX_LENGTH,
    USERNAME_MAX_LENGTH,
)
from app.platform.pagination import PageQuery

PASSWORD_MIN_LENGTH = 6
PASSWORD_MAX_LENGTH = 128
ROLE_CODE_PATTERN = r"^[a-z][a-z0-9_]*$"
SEARCH_MAX_LENGTH = 100


# ---- list queries(服务端分页 / 过滤 / 排序)----
class UserListQuery(PageQuery):
    """GET /users 的查询参数: q 模糊匹配用户名 / 显示名; role 可重复传多个角色码(任一命中)。"""

    q: str | None = Field(default=None, max_length=SEARCH_MAX_LENGTH)
    is_active: bool | None = None
    role: list[str] = Field(default_factory=list)
    sort: Literal["id", "username", "display_name", "is_active", "created_at"] | None = None


class RoleListQuery(PageQuery):
    """GET /roles 的查询参数: q 模糊匹配角色码 / 名称。"""

    q: str | None = Field(default=None, max_length=SEARCH_MAX_LENGTH)
    is_system: bool | None = None
    sort: Literal["id", "code", "name", "created_at"] | None = None


# ---- auth ----
class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=USERNAME_MAX_LENGTH)
    password: str = Field(min_length=1, max_length=PASSWORD_MAX_LENGTH)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int


class ChangePasswordRequest(BaseModel):
    old_password: str = Field(min_length=1, max_length=PASSWORD_MAX_LENGTH)
    new_password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)


# ---- role ----
class RoleBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str


class RoleCreate(BaseModel):
    code: str = Field(min_length=1, max_length=ROLE_CODE_MAX_LENGTH, pattern=ROLE_CODE_PATTERN)
    name: str = Field(min_length=1, max_length=ROLE_NAME_MAX_LENGTH)
    description: str | None = Field(default=None, max_length=DESCRIPTION_MAX_LENGTH)
    permission_codes: list[str] = Field(default_factory=list)


class RoleUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=ROLE_NAME_MAX_LENGTH)
    description: str | None = Field(default=None, max_length=DESCRIPTION_MAX_LENGTH)


class RolePermissionsUpdate(BaseModel):
    permission_codes: list[str]


class RolePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    description: str | None
    is_system: bool
    permission_codes: list[str]
    created_at: datetime
    updated_at: datetime


# ---- user ----
class UserCreate(BaseModel):
    username: str = Field(min_length=1, max_length=USERNAME_MAX_LENGTH)
    display_name: str = Field(min_length=1, max_length=DISPLAY_NAME_MAX_LENGTH)
    password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)
    role_codes: list[str] = Field(default_factory=list)


class UserUpdate(BaseModel):
    """管理员改用户: 显示名、启停、重置密码, 只传想改的字段。"""

    display_name: str | None = Field(default=None, min_length=1, max_length=DISPLAY_NAME_MAX_LENGTH)
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)


class UserRolesUpdate(BaseModel):
    role_codes: list[str]


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    display_name: str
    is_active: bool
    roles: list[RoleBrief]
    created_at: datetime
    updated_at: datetime


class MePublic(UserPublic):
    """当前登录人: 在 UserPublic 之上带权限码并集, 前端据此控制菜单与按钮。"""

    permission_codes: list[str]


# ---- permission ----
class PermissionPublic(BaseModel):
    code: str
    description: str
    module: str
