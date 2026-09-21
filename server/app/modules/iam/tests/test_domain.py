"""领域层单测: 纯对象, 不碰数据库。权限判定与角色保护规则都在实体里。"""

import pytest

from app.modules.iam.domain.exceptions import SystemRoleError
from app.modules.iam.domain.model import Role, User


def _user_with(*roles: Role) -> User:
    user = User.create("alice", "Alice", "hash")
    user.assign_roles(list(roles))
    return user


def test_should_grant_everything_with_wildcard() -> None:
    admin = Role.create("platform_admin", "平台管理员", is_system=True)
    admin.set_permissions(["*"])

    user = _user_with(admin)

    assert user.has_permission("anything:write") is True
    assert user.has_permissions(("user:read", "role:write")) is True
    assert user.permission_codes == ["*"]


def test_should_grant_only_bound_codes() -> None:
    viewer = Role.create("viewer", "查看者")
    viewer.set_permissions(["user:read", "role:read"])

    user = _user_with(viewer)

    assert user.has_permission("user:read") is True
    assert user.has_permission("user:write") is False
    assert user.has_permissions(("user:read", "user:write")) is False


def test_should_union_permissions_across_roles_without_duplicates() -> None:
    a = Role.create("a", "A")
    a.set_permissions(["user:read", "role:read"])
    b = Role.create("b", "B")
    b.set_permissions(["role:read", "role:write"])

    assert _user_with(a, b).permission_codes == ["user:read", "role:read", "role:write"]


def test_should_dedupe_and_keep_order_when_setting_permissions() -> None:
    role = Role.create("r", "R")

    role.set_permissions(["b", "a", "b"])

    assert role.permission_codes == ["b", "a"]


def test_should_deny_nothing_when_user_has_no_roles() -> None:
    assert _user_with().has_permission("user:read") is False


def test_should_protect_system_role_from_deletion() -> None:
    role = Role.create("member", "普通成员", is_system=True)

    with pytest.raises(SystemRoleError):
        role.ensure_deletable(holder_count=0)


def test_should_protect_role_still_assigned_to_users() -> None:
    role = Role.create("viewer", "查看者")

    with pytest.raises(SystemRoleError, match="assigned"):
        role.ensure_deletable(holder_count=2)
    role.ensure_deletable(holder_count=0)


def test_should_toggle_active_flag() -> None:
    user = _user_with()

    user.deactivate()
    assert user.is_active is False
    user.activate()
    assert user.is_active is True
