"""应用配置(平台层): Spring Boot 风格的 YAML 分 profile 配置。

加载顺序(后者覆盖前者, 嵌套键**深度合并**):

1. 代码默认值(本文件各 Settings 模型的字段默认)
2. ``config/application.yaml``            公共配置(common)
3. ``config/application-{profile}.yaml``  当前 profile(dev / test / prod)
4. ``.env`` 文件(可选, 位于 server/ 下, 一般不需要)
5. 环境变量 ``APP_<段>__<键>``, 例: ``APP_DATABASE__URL``、``APP_LOGGING__LEVEL``
6. 构造入参(仅测试用)

- profile 由环境变量 ``APP_PROFILE`` 决定(默认 dev), 等价于 ``spring.profiles.active``。
- YAML 内支持 ``${ENV_NAME}`` / ``${ENV_NAME:default}`` 占位符, 从环境变量取值, 与 Spring 一致。
- 配置目录默认 ``server/config``, 可用 ``APP_CONFIG_DIR`` 覆盖(测试用)。
- ``reload_settings()`` 是热更钩子: 未来接配置中心时在变更回调里调用它原地刷新单例。
"""

import os
import re
from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel, SecretStr
from pydantic.fields import FieldInfo
from pydantic_settings import BaseSettings, PydanticBaseSettingsSource, SettingsConfigDict

PROFILE_ENV = "APP_PROFILE"
CONFIG_DIR_ENV = "APP_CONFIG_DIR"
DEFAULT_PROFILE = "dev"
COMMON_CONFIG_FILE = "application.yaml"

_SERVER_DIR = Path(__file__).resolve().parents[2]
DEFAULT_CONFIG_DIR = _SERVER_DIR / "config"

# ${NAME} 或 ${NAME:default}; default 可含冒号(如数据库 URL)
_PLACEHOLDER = re.compile(r"\$\{([A-Za-z_][A-Za-z0-9_]*)(?::([^}]*))?\}")


class ConfigError(RuntimeError):
    """配置文件本身有问题(格式错误、占位符无值), 启动即失败。"""


def active_profile() -> str:
    return os.environ.get(PROFILE_ENV, DEFAULT_PROFILE)


def config_dir() -> Path:
    return Path(os.environ.get(CONFIG_DIR_ENV, str(DEFAULT_CONFIG_DIR)))


def resolve_placeholders(value: Any) -> Any:
    """递归替换 YAML 值里的 ${ENV} / ${ENV:default} 占位符。"""
    if isinstance(value, str):
        return _PLACEHOLDER.sub(_replace_one, value)
    if isinstance(value, dict):
        return {key: resolve_placeholders(item) for key, item in value.items()}
    if isinstance(value, list):
        return [resolve_placeholders(item) for item in value]
    return value


def _replace_one(match: re.Match[str]) -> str:
    name, default = match.group(1), match.group(2)
    env_value = os.environ.get(name)
    if env_value is not None:
        return env_value
    if default is not None:
        return default
    raise ConfigError(f"占位符 ${{{name}}} 未在环境变量中找到, 且未提供默认值")


class YamlSource(PydanticBaseSettingsSource):
    """把一个 YAML 文件作为 pydantic-settings 配置源; 文件不存在则视为空。"""

    def __init__(self, settings_cls: type[BaseSettings], path: Path) -> None:
        super().__init__(settings_cls)
        self._path = path

    def get_field_value(self, field: FieldInfo, field_name: str) -> tuple[Any, str, bool]:
        # 整体在 __call__ 里一次返回, 无需逐字段取值。
        return None, field_name, False

    def __call__(self) -> dict[str, Any]:
        if not self._path.is_file():
            return {}
        loaded = yaml.safe_load(self._path.read_text(encoding="utf-8")) or {}
        if not isinstance(loaded, dict):
            raise ConfigError(f"配置文件 {self._path} 顶层必须是映射(key: value)")
        resolved: dict[str, Any] = resolve_placeholders(loaded)
        return resolved


class ServerSettings(BaseModel):
    name: str = "ddd-base"
    api_prefix: str = "/api"
    cors_origins: list[str] = ["*"]
    docs_enabled: bool = True


class DatabaseSettings(BaseModel):
    url: str = "sqlite+aiosqlite:///./data/dev.db"
    echo_sql: bool = False


class LoggingSettings(BaseModel):
    level: str = "INFO"
    dir: str = "logs"
    json_file: str = "app.jsonl"
    rotation_when: str = "H"
    rotation_interval_hours: int = 8
    backup_count: int = 30


class SchedulerSettings(BaseModel):
    enabled: bool = True


class ModulesSettings(BaseModel):
    """启用哪些业务模块(顺序即路由挂载顺序); 名字必须在 modules/registry.AVAILABLE 里登记过。"""

    enabled: list[str] = ["iam"]


class McpSettings(BaseModel):
    audience: str = ""
    signing_secret: SecretStr = SecretStr("")


class AuthSettings(BaseModel):
    """登录令牌与初始管理员。生产必须用环境变量 JWT_SECRET 覆盖密钥(见 application-prod.yaml)。"""

    # HS256 要求密钥 >= 32 字节; 这个只给 dev / test 用
    jwt_secret: str = "dev-only-secret-change-me-before-going-to-prod"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 480
    # 种子迁移创建的平台管理员账号; 首次登录后请改密码
    bootstrap_admin_username: str = "admin"
    bootstrap_admin_password: str = "admin123"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="APP_",
        env_nested_delimiter="__",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    profile: str = DEFAULT_PROFILE
    server: ServerSettings = ServerSettings()
    database: DatabaseSettings = DatabaseSettings()
    logging: LoggingSettings = LoggingSettings()
    scheduler: SchedulerSettings = SchedulerSettings()
    modules: ModulesSettings = ModulesSettings()
    auth: AuthSettings = AuthSettings()
    mcp: McpSettings = McpSettings()

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: type[BaseSettings],
        init_settings: PydanticBaseSettingsSource,
        env_settings: PydanticBaseSettingsSource,
        dotenv_settings: PydanticBaseSettingsSource,
        file_secret_settings: PydanticBaseSettingsSource,
    ) -> tuple[PydanticBaseSettingsSource, ...]:
        directory = config_dir()
        profile_file = directory / f"application-{active_profile()}.yaml"
        # 靠前的源优先级高; pydantic-settings 对嵌套键做深度合并。
        return (
            init_settings,
            env_settings,
            dotenv_settings,
            YamlSource(settings_cls, profile_file),
            YamlSource(settings_cls, directory / COMMON_CONFIG_FILE),
        )


settings = Settings()


def reload_settings() -> Settings:
    """从 YAML + 环境重新加载, **原地更新单例**(热更 seam, 见模块 docstring)。"""
    fresh = Settings()
    for name in Settings.model_fields:
        setattr(settings, name, getattr(fresh, name))
    return settings
