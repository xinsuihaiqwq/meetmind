"""
MeetMind 全局配置管理。

使用 pydantic-settings 从 .env 文件和环境变量加载配置。
"""

import os
from pathlib import Path
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


# 项目根目录（backend/ 的上一级）
BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    """应用配置类，所有配置项通过 .env 文件或环境变量设置。"""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ── App ──
    APP_NAME: str = "MeetMind"
    DEBUG: bool = True
    SECRET_KEY: str = "change-me-to-a-random-secret-string"

    # ── Database ──
    DATABASE_URL: str = "sqlite+aiosqlite:///./meetmind.db"

    # ── LLM ──
    LLM_PROVIDER: str = "openai"            # openai | deepseek | qwen
    LLM_API_KEY: str = ""
    LLM_MODEL: str = "gpt-4o-mini"
    LLM_BASE_URL: str = ""                  # 留空则使用供应商默认
    LLM_TEMPERATURE: float = 0.1
    LLM_MAX_TOKENS: int = 4096
    LLM_TIMEOUT: int = 60

    # ── Speech ──
    DASHSCOPE_API_KEY: str = ""
    DASHSCOPE_API_SECRET: str = ""

    # ── Email ──
    SMTP_HOST: str = "smtp.qq.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""

    # ── File Upload ──
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE_MB: int = 500

    # ── Mock Mode (开发时无需真实 API Key) ──
    SPEECH_MOCK: bool = False
    LLM_MOCK: bool = False

    # ── CORS ──
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    # ── JWT ──
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_HOURS: int = 24

    @property
    def cors_origin_list(self) -> list[str]:
        """解析逗号分隔的 CORS origins 为列表。"""
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def upload_path(self) -> Path:
        """上传文件存储的绝对路径。"""
        path = Path(self.UPLOAD_DIR)
        if not path.is_absolute():
            path = BASE_DIR / self.UPLOAD_DIR
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def max_upload_bytes(self) -> int:
        """最大上传文件大小（字节）。"""
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    @property
    def llm_base_url(self) -> str:
        """获取 LLM API 的 base_url，留空则用供应商默认。"""
        if self.LLM_BASE_URL:
            return self.LLM_BASE_URL
        providers = {
            "openai": "https://api.openai.com/v1",
            "deepseek": "https://api.deepseek.com/v1",
            "qwen": "https://dashscope.aliyuncs.com/compatible-mode/v1",
        }
        return providers.get(self.LLM_PROVIDER, "https://api.openai.com/v1")


@lru_cache()
def get_settings() -> Settings:
    """返回缓存的 Settings 单例。"""
    return Settings()
