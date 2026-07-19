"""
API 公共依赖 — JWT 验证 + 数据库会话注入。
"""

import logging

from fastapi import Depends, HTTPException, Query, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.services.auth_service import decode_access_token, get_user_by_id

logger = logging.getLogger(__name__)

# ── JWT Bearer ──
security = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    db: AsyncSession = Depends(get_db),
):
    """
    从请求的 Bearer Token 中解析当前登录用户。

    Token 无效/过期/用户不存在 → 401。
    未提供 Token → 401。
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="请先登录",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials

    try:
        payload = decode_access_token(token)
        user_id = int(payload.get("sub", 0))
        if user_id == 0:
            raise HTTPException(status_code=401, detail="Token 无效")
    except JWTError as e:
        logger.warning(f"JWT decode failed: {e}")
        raise HTTPException(status_code=401, detail="Token 已过期或无效")

    user = await get_user_by_id(db, user_id)
    return user


async def get_user_from_token_or_query(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    token: str | None = Query(None, alias="token"),
    db: AsyncSession = Depends(get_db),
):
    """从 Bearer Header 或 ?token= 查询参数获取用户（导出端点用）。"""
    actual_token = None
    if credentials:
        actual_token = credentials.credentials
    elif token:
        actual_token = token

    if not actual_token:
        raise HTTPException(status_code=401, detail="请先登录")

    try:
        payload = decode_access_token(actual_token)
        user_id = int(payload.get("sub", 0))
        if user_id == 0:
            raise HTTPException(status_code=401, detail="Token 无效")
    except JWTError:
        raise HTTPException(status_code=401, detail="Token 已过期或无效")

    return await get_user_by_id(db, user_id)
