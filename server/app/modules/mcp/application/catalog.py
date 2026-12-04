from collections.abc import Iterable

from app.modules.iam.domain.model import User
from app.platform.config import ConfigError
from app.platform.read_tool import ReadTool


class ToolCatalog:
    def __init__(self, tools: Iterable[ReadTool]) -> None:
        self._tools: dict[str, ReadTool] = {}
        for tool in tools:
            if tool.name in self._tools:
                raise ConfigError(f"MCP 工具名重复 {tool.name!r}")
            self._tools[tool.name] = tool

    def list_visible(self, user: User) -> list[ReadTool]:
        return [tool for tool in self._tools.values() if user.has_permissions((tool.permission,))]

    def registered_name(self, name: str) -> str | None:
        tool = self._tools.get(name)
        return tool.name if tool is not None else None

    def lookup(self, user: User, name: str) -> ReadTool | None:
        tool = self._tools.get(name)
        return tool if tool and user.has_permissions((tool.permission,)) else None
