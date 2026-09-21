"""健康检查路由(平台级, 不属于任何业务模块)。"""

from fastapi import APIRouter

from app.platform.config import settings

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "profile": settings.profile}
