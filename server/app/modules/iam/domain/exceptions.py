"""iam 领域异常: 全局处理器按类属性映射为 HTTP 状态码 + 错误码。"""

from app.platform.exceptions import ConflictError, DomainError, UnauthorizedError


class InvalidCredentialsError(UnauthorizedError):
    code = "invalid_credentials"


class InactiveUserError(UnauthorizedError):
    code = "user_inactive"


class SystemRoleError(DomainError):
    """角色不可删除: 系统角色(platform_admin / member), 或仍有用户持有。"""

    code = "role_protected"


class UnknownPermissionError(DomainError):
    code = "unknown_permission"


class UsernameTakenError(ConflictError):
    code = "username_taken"


class RoleCodeTakenError(ConflictError):
    code = "role_code_taken"


class WrongPasswordError(DomainError):
    code = "wrong_password"
