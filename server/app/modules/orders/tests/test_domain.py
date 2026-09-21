"""领域层单测: 纯对象, 不碰数据库。规则都在实体里, 这里逐条验证。"""

import pytest

from app.modules.orders.domain.exceptions import EmptyOrderError, InvalidLineError, OrderStateError
from app.modules.orders.domain.model import Order, OrderStatus


def _draft() -> Order:
    return Order.place("alice", [("sku-1", 2, 150), ("sku-2", 1, 300)])


def test_should_start_as_draft_with_lines() -> None:
    order = _draft()

    assert order.status is OrderStatus.DRAFT
    assert len(order.lines) == 2


def test_should_compute_total_from_lines() -> None:
    assert _draft().total_cents == 2 * 150 + 300


def test_should_confirm_draft_with_lines() -> None:
    order = _draft()

    order.confirm()

    assert order.status is OrderStatus.CONFIRMED


def test_should_reject_confirm_when_no_lines() -> None:
    order = Order.place("bob")

    with pytest.raises(EmptyOrderError):
        order.confirm()


def test_should_reject_confirm_twice() -> None:
    order = _draft()
    order.confirm()

    with pytest.raises(OrderStateError):
        order.confirm()


def test_should_reject_add_line_after_confirm() -> None:
    order = _draft()
    order.confirm()

    with pytest.raises(OrderStateError):
        order.add_line("sku-3", 1, 100)


def test_should_reject_invalid_line_values() -> None:
    order = Order.place("bob")

    with pytest.raises(InvalidLineError):
        order.add_line("sku", 0, 100)
    with pytest.raises(InvalidLineError):
        order.add_line("sku", 1, -1)


def test_should_cancel_from_any_state_but_not_twice() -> None:
    order = _draft()
    order.confirm()

    order.cancel()

    assert order.status is OrderStatus.CANCELLED
    with pytest.raises(OrderStateError):
        order.cancel()


def test_should_reject_rename_when_cancelled() -> None:
    order = _draft()
    order.cancel()

    with pytest.raises(OrderStateError):
        order.rename_customer("carol")
