"""权限码目录: 来自各已启用模块在代码里的声明, 不建表。"""

from collections.abc import Sequence

from app.modules.iam.application.schemas import PermissionPublic
from app.modules.iam.domain.exceptions import UnknownPermissionError
from app.platform.module import Module


class PermissionService:
    def __init__(self, modules: Sequence[Module]) -> None:
        self._modules = modules

    def catalog(self) -> list[PermissionPublic]:
        return [
            PermissionPublic(code=item.code, description=item.description, module=module.name)
            for module in self._modules
            for item in module.permissions
        ]

    def known_codes(self) -> set[str]:
        return {item.code for module in self._modules for item in module.permissions}

    def ensure_known(self, codes: Sequence[str]) -> None:
        unknown = sorted(set(codes) - self.known_codes())
        if unknown:
            raise UnknownPermissionError(f"unknown permission codes: {unknown}")
