"""
数据库引擎与会话工厂。

使用 SQLAlchemy 2.0 异步模式。开发期使用 SQLite+aiosqlite，
后续切换 MySQL 只需改 DATABASE_URL。
"""

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.config import get_settings

settings = get_settings()

# ── 异步引擎 ──
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,          # DEBUG 模式打印 SQL
    future=True,
)

# ── 会话工厂 ──
async_session = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


# ── 声明式基类 ──
class Base(DeclarativeBase):
    """所有 ORM 模型继承此基类。"""
    pass


async def get_db() -> AsyncSession:
    """FastAPI 依赖注入：每次请求获取一个异步数据库会话。"""
    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    """创建所有表（开发期使用，生产应使用 Alembic 迁移）。"""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def drop_db():
    """删除所有表（仅用于测试）。"""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
