from datetime import timedelta

import jwt
import pytest
from pydantic import SecretStr

from app.modules.iam.domain.model import User
from app.modules.mcp.infrastructure.credentials import issue_token, verify_token
from app.platform.config import ConfigError, McpSettings, Settings, settings
from app.platform.exceptions import UnauthorizedError
from app.platform.time import utcnow

AUDIENCE = "http://127.0.0.1:8901/mcp"
TEST_SECRET = "isolated-test-signing-secret-for-mcp-only"


@pytest.fixture
def config() -> Settings:
    return settings.model_copy(
        update={
            "mcp": McpSettings(audience=AUDIENCE, signing_secret=SecretStr(TEST_SECRET)),
            "auth": settings.auth.model_copy(update={"jwt_secret": "test-only-rest-key-that-is-safe-in-ids"}),
        }
    )


@pytest.fixture
def account() -> User:
    return User(id=42, password_hash="unit-test-only-account-mark", is_active=True)


def test_should_issue_a_short_lived_subject_bound_token(config: Settings, account: User) -> None:
    token = issue_token(config, account)
    claims = jwt.decode(token, TEST_SECRET, algorithms=["HS256"], audience=AUDIENCE, issuer="mcp-controlled")
    assert claims["sub"] == "42"
    assert claims["exp"] - claims["iat"] == 900
    assert verify_token(config, token).user_id == 42
    assert len(claims["account_binding"]) == 64 and account.password_hash not in str(claims)


@pytest.mark.parametrize("minutes", [0, -1, 31])
def test_should_reject_issue_when_duration_outside_policy(config: Settings, minutes: int, account: User) -> None:
    with pytest.raises(ValueError):
        issue_token(config, account, minutes=minutes)


@pytest.mark.parametrize("missing", ["iss", "aud", "sub", "iat", "exp", "account_binding"])
def test_should_reject_token_when_claim_missing(config: Settings, missing: str) -> None:
    now = utcnow()
    claims = {
        "account_binding": "0" * 64,
        "iss": "mcp-controlled",
        "aud": AUDIENCE,
        "sub": "1",
        "iat": now,
        "exp": now + timedelta(minutes=1),
    }
    del claims[missing]
    with pytest.raises(UnauthorizedError):
        verify_token(config, jwt.encode(claims, TEST_SECRET, algorithm="HS256"))


@pytest.mark.parametrize(
    "changes",
    [
        {"iss": "rest"},
        {"aud": "https://other.invalid/mcp"},
        {"aud": [AUDIENCE, "other"]},
        {"sub": "x"},
        {"sub": "-1"},
        {"sub": str(2**31)},
        {"account_binding": "invalid"},
        {"iat": []},
        {"exp": 1},
        {"exp": int(utcnow().timestamp()) + 2000},
    ],
)
def test_should_reject_invalid_signed_claims(config: Settings, changes: dict[str, object]) -> None:
    now = int(utcnow().timestamp())
    claims = {
        "account_binding": "0" * 64,
        "iss": "mcp-controlled",
        "aud": AUDIENCE,
        "sub": "1",
        "iat": now,
        "exp": now + 900,
        **changes,
    }
    with pytest.raises(UnauthorizedError):
        verify_token(config, jwt.encode(claims, TEST_SECRET, algorithm="HS256"))


def test_should_reject_token_when_signature_tampered(config: Settings, account: User) -> None:
    header, payload, signature = issue_token(config, account).split(".")
    altered = ("A" if signature[0] != "A" else "B") + signature[1:]
    with pytest.raises(UnauthorizedError):
        verify_token(config, f"{header}.{payload}.{altered}")


@pytest.mark.parametrize(
    ("audience", "secret", "profile"),
    [
        ("", TEST_SECRET, "test"),
        (AUDIENCE, "short", "test"),
        (AUDIENCE, "test-only-rest-key-that-is-safe-in-ids", "test"),
        ("https://Example.org:443/mcp", TEST_SECRET, "prod"),
        (AUDIENCE, TEST_SECRET, "prod"),
        ("http://example.org/mcp", TEST_SECRET, "dev"),
        ("https://example.org/mcp/", TEST_SECRET, "prod"),
        ("https://user@example.org/mcp", TEST_SECRET, "prod"),
        ("https://example.org:*/mcp", TEST_SECRET, "prod"),
        ("https://example.org/mcp?q=x", TEST_SECRET, "prod"),
    ],
)
def test_should_refuse_to_issue_when_config_unsafe(
    config: Settings, audience: str, secret: str, profile: str, account: User
) -> None:
    config.mcp = McpSettings(audience=audience, signing_secret=SecretStr(secret))
    config.profile = profile
    with pytest.raises(ConfigError):
        issue_token(config, account)
