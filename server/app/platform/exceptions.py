"""统一业务异常 + 全局异常处理器。

领域层 / 应用层只抛与传输无关的 AppError 子类, 由这里集中映射为 HTTP 响应:
``{"detail": 人读信息, "code": 机读错误码}``。路由层不 try/except。

- DomainError       400  领域规则被违反(状态流转非法、不变量不满足)
- UnauthorizedError 401  未登录 / 令牌无效
- ForbiddenError    403  已登录但无权限
- NotFoundError     404  资源不存在
- ConflictError     409  与现有数据冲突(唯一键重复等)
模块自己的异常继承这些即可, 无需再注册处理器。
"""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class AppError(Exception):
    """业务异常基类。子类通过类属性声明 HTTP 状态码与错误码。"""

    status_code: int = 400
    code: str = "app_error"

    def __init__(self, message: str, *, code: str | None = None) -> None:
        super().__init__(message)
        self.message = message
        if code is not None:
            self.code = code


class DomainError(AppError):
    status_code = 400
    code = "domain_rule_violated"


class UnauthorizedError(AppError):
    status_code = 401
    code = "unauthorized"


class ForbiddenError(AppError):
    status_code = 403
    code = "forbidden"


class NotFoundError(AppError):
    status_code = 404
    code = "not_found"

    def __init__(self, resource: str, identifier: object) -> None:
        super().__init__(f"{resource} not found: {identifier!r}")
        self.resource = resource
        self.identifier = identifier


class ConflictError(AppError):
    status_code = 409
    code = "conflict"


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        headers = {"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None
        return JSONResponse(
            status_code=exc.status_code, content={"detail": exc.message, "code": exc.code}, headers=headers
        )
