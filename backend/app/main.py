"""
MeetMind FastAPI 入口。

应用生命周期管理、CORS、全局异常处理、路由注册。
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings

# ── 日志 ──
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s:%(funcName)s:%(lineno)d | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)


# ── 生命周期 ──
@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用启动/关闭时执行。"""
    settings = get_settings()
    logger.info(f"🚀 {settings.APP_NAME} starting | DEBUG={settings.DEBUG}")
    logger.info(f"   LLM Provider: {settings.LLM_PROVIDER} | Model: {settings.LLM_MODEL}")
    logger.info(f"   Speech Mock: {settings.SPEECH_MOCK} | LLM Mock: {settings.LLM_MOCK}")

    # 启动时自动建表（开发期便捷，生产用 Alembic）
    from app.database import init_db
    await init_db()
    logger.info("   Database tables initialized")

    yield
    logger.info(f"🛑 {settings.APP_NAME} shutting down")


# ── 创建应用 ──
settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    description="AI 驱动的会议纪要自动生成助手",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── CORS 中间件 ──
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── 全局异常处理 ──
class MeetMindError(Exception):
    """应用自定义异常基类。"""
    status_code: int = 500

    def __init__(self, message: str, status_code: int | None = None):
        super().__init__(message)
        if status_code is not None:
            self.status_code = status_code


@app.exception_handler(MeetMindError)
async def meetmind_exception_handler(request: Request, exc: MeetMindError):
    """捕获应用自定义异常，返回统一格式错误响应。"""
    logger.error(f"MeetMindError: {exc} | path={request.url.path}")
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": str(exc)},
    )


# ── 健康检查 ──
@app.get("/api/v1/health", tags=["System"])
async def health_check():
    """服务健康检查端点。"""
    return {"status": "ok", "service": settings.APP_NAME, "version": "1.0.0"}


# ── 路由注册 ──
from app.api.auth import router as auth_router
from app.api.upload import router as upload_router
from app.api.transcribe import router as transcribe_router
from app.api.summarize import router as summarize_router
from app.api.meetings import router as meetings_router
from app.api.action_items import router as action_items_router
from app.api.issues import router as issues_router
from app.api.export import router as export_router
from app.api.settings import router as settings_router
from app.api.conversations import router as conversations_router
from app.api.knowledge import router as knowledge_router

app.include_router(auth_router, prefix="/api/v1")
app.include_router(upload_router, prefix="/api/v1")
app.include_router(transcribe_router, prefix="/api/v1")
app.include_router(summarize_router, prefix="/api/v1")
app.include_router(meetings_router, prefix="/api/v1")
app.include_router(action_items_router, prefix="/api/v1")
app.include_router(issues_router, prefix="/api/v1")
app.include_router(export_router, prefix="/api/v1")
app.include_router(settings_router, prefix="/api/v1")
app.include_router(conversations_router, prefix="/api/v1")
app.include_router(knowledge_router, prefix="/api/v1")
