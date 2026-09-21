"""platform/security: argon2 密码哈希 + JWT 访问令牌。"""

import pytest

from app.platform.exceptions import UnauthorizedError
from app.platform.security import create_access_token, decode_access_token, hash_password, verify_password


def test_should_verify_correct_password_and_reject_wrong() -> None:
    hashed = hash_password("s3cret")

    assert hashed != "s3cret"
    assert verify_password("s3cret", hashed) is True
    assert verify_password("wrong", hashed) is False


def test_should_reject_malformed_hash_instead_of_raising() -> None:
    assert verify_password("s3cret", "not-a-valid-hash") is False


def test_should_round_trip_access_token() -> None:
    token = create_access_token("42")

    assert decode_access_token(token) == "42"


def test_should_reject_expired_token() -> None:
    token = create_access_token("42", expires_minutes=-1)

    with pytest.raises(UnauthorizedError, match="expired"):
        decode_access_token(token)


def test_should_reject_tampered_token() -> None:
    token = create_access_token("42")

    with pytest.raises(UnauthorizedError, match="invalid"):
        decode_access_token(token[:-2] + "xx")
