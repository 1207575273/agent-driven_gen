import pytest
from pydantic import BaseModel, RootModel

from app.platform.config import ConfigError
from app.platform.read_tool import define_read_tool
from app.platform.uow import UnitOfWork


class Scalar(RootModel[int]): ...


class ObjectResult(BaseModel):
    value: int


def test_should_reject_non_object_tool_output_at_registration() -> None:
    async def handler(uow: UnitOfWork, query: ObjectResult) -> Scalar:
        return Scalar(query.value)

    with pytest.raises(ConfigError, match="scalar_read"):
        define_read_tool(
            name="scalar_read",
            description="标量出参",
            permission="sample:read",
            input_model=ObjectResult,
            output_model=Scalar,
            handler=handler,
        )


def test_should_reject_non_object_tool_input_at_registration() -> None:
    async def handler(uow: UnitOfWork, query: Scalar) -> ObjectResult:
        return ObjectResult(value=query.root)

    with pytest.raises(ConfigError, match="scalar_read"):
        define_read_tool(
            name="scalar_read",
            description="标量入参",
            permission="sample:read",
            input_model=Scalar,
            output_model=ObjectResult,
            handler=handler,
        )
