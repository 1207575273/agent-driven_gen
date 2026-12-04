"""受控客户端的凭证和传输边界。"""

from ipaddress import ip_address
from urllib.parse import SplitResult, urlsplit

from app.platform.config import ConfigError, Settings

MCP_PATH = "/mcp"
ISSUER = "mcp-controlled"
ALGORITHM = "HS256"
MIN_SECRET_BYTES = 32
DEFAULT_TOKEN_MINUTES = 15
MAX_TOKEN_MINUTES = 30
MAX_USER_ID = 2**31 - 1  # IAM 主键在 PostgreSQL 中是 INTEGER。
PROTOCOL_VERSION = "2026-07-28"
MAX_BODY_BYTES = 64 * 1024
REQUESTS_PER_MINUTE = 60
WINDOW_SECONDS = 60
TOOL_TIMEOUT_SECONDS = 10


def _loopback(host: str) -> bool:
    if host == "localhost":
        return True
    try:
        return ip_address(host).is_loopback
    except ValueError:
        return False


def validate_config(config: Settings) -> SplitResult:
    audience = config.mcp.audience
    try:
        url = urlsplit(audience)
        port = url.port
    except ValueError:
        raise ConfigError("mcp.audience 地址或端口无效") from None
    if (
        not url.hostname
        or url.username is not None
        or url.path != MCP_PATH
        or "?" in audience
        or "#" in audience
        or any(char.isspace() or char in "\\*%" for char in audience)
        or not audience.isascii()
        or port == 0
        or url.netloc.endswith(":")
    ):
        raise ConfigError("mcp.audience 必须是包含 /mcp 的规范地址")
    hostname = f"[{url.hostname}]" if ":" in url.hostname else url.hostname
    default_port = {"http": 80, "https": 443}.get(url.scheme)
    authority = hostname if port in (None, default_port) else f"{hostname}:{port}"
    if audience != f"{url.scheme}://{authority}{MCP_PATH}":
        raise ConfigError("mcp.audience 需要小写主机名并省略默认端口")
    if url.scheme != "https" and not (url.scheme == "http" and config.profile != "prod" and _loopback(url.hostname)):
        raise ConfigError("mcp.audience 需要 HTTPS, 开发或测试可用环回 HTTP")
    secret = config.mcp.signing_secret.get_secret_value()
    if len(secret.encode()) < MIN_SECRET_BYTES or secret == config.auth.jwt_secret:
        raise ConfigError("mcp.signing_secret 需要至少 32 字节的独立密钥")
    return url
