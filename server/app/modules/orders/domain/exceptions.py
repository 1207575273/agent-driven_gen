"""orders 领域异常: 继承平台层 DomainError, 全局处理器自动映射为 400 + 错误码。"""

from app.platform.exceptions import DomainError


class OrderStateError(DomainError):
    """当前状态不允许该操作(如已确认的订单不能再改行)。"""

    code = "order_invalid_state"


class EmptyOrderError(DomainError):
    """没有任何明细行的订单不能确认。"""

    code = "order_empty"


class InvalidLineError(DomainError):
    """明细行数据违反不变量(数量 < 1、单价 < 0)。"""

    code = "order_line_invalid"
