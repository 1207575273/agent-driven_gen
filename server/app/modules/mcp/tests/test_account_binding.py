import pytest
from pydantic import SecretStr
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.modules.iam.domain.model import User
from app.modules.iam.infrastructure.repository import SqlAlchemyUserRepository
from app.modules.mcp.infrastructure.credentials import verify_token
from app.modules.mcp.interface.issue_token import issue_for_user
from app.platform import db
from app.platform.config import McpSettings, settings
from app.platform.exceptions import UnauthorizedError
from app.platform.security import hash_password
from app.platform.uow import UnitOfWork
from conftest import SeededUsers


async def test_should_bind_to_account_when_sqlite_reuses_an_id(
    monkeypatch: pytest.MonkeyPatch, session_factory: async_sessionmaker[AsyncSession], seeded: SeededUsers
) -> None:
    monkeypatch.setattr(db, "async_session_factory", session_factory)
    monkeypatch.setattr(
        settings,
        "mcp",
        McpSettings(audience="http://localhost/mcp", signing_secret=SecretStr("binding-test-only-" * 3)),
    )
    original = verify_token(settings, await issue_for_user(settings, seeded.member_id))
    async with UnitOfWork() as uow:
        users = SqlAlchemyUserRepository(uow.session)
        old = await users.get(seeded.member_id)
        assert old is not None
        await users.remove(old)
        await uow.commit()
    with pytest.raises(UnauthorizedError):
        await issue_for_user(settings, seeded.member_id)
    with pytest.raises(ValueError):
        await issue_for_user(settings, 2**31)
    async with UnitOfWork() as uow:
        users = SqlAlchemyUserRepository(uow.session)
        replacement = User.create("bob", "新账号", hash_password("bob12345"))
        await users.add(replacement)
        await uow.commit()
        assert replacement.id == original.user_id
        with pytest.raises(UnauthorizedError):
            original.require_account(settings, replacement)
        fresh = verify_token(settings, await issue_for_user(settings, replacement.id))
        fresh.require_account(settings, replacement)
        replacement.deactivate()
        await uow.commit()
    with pytest.raises(UnauthorizedError):
        await issue_for_user(settings, seeded.member_id)
