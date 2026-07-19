"""
认证服务 — JWT 签发/验证、密码哈希、注册/登录逻辑。
"""

from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt
from passlib.hash import bcrypt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.user import User
from app.models.user_settings import UserSettings
from app.schemas.auth import RegisterRequest, AuthResponse, UserResponse

settings = get_settings()


# ── 密码 ──
def hash_password(password: str) -> str:
    """bcrypt 哈希密码。"""
    return bcrypt.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """验证明文密码是否匹配哈希。"""
    return bcrypt.verify(plain_password, hashed_password)


# ── JWT ──
def create_access_token(user_id: int, email: str) -> str:
    """签发 JWT access token，默认 24h 过期。"""
    expire = datetime.now(timezone.utc) + timedelta(hours=settings.JWT_EXPIRE_HOURS)
    payload = {
        "sub": str(user_id),
        "email": email,
        "exp": expire,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict:
    """解码 JWT，返回 payload。解码失败抛出 JWTError。"""
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])


# ── 业务逻辑 ──
async def register_user(db: AsyncSession, data: RegisterRequest) -> AuthResponse:
    """
    注册新用户。

    - 校验 email 唯一性
    - 创建 User + UserSettings
    - 返回 JWT + 用户信息
    """
    # 检查 email 是否已注册
    result = await db.execute(select(User).where(User.email == data.email))
    if result.scalar_one_or_none():
        from fastapi import HTTPException
        raise HTTPException(status_code=409, detail="该邮箱已注册")

    # 创建用户
    hashed_pw = hash_password(data.password)
    user = User(
        email=data.email,
        username=data.username,
        hashed_password=hashed_pw,
        avatar_initial=data.username[0].upper(),
    )
    db.add(user)
    await db.flush()  # 获取 user.id

    # 创建默认设置
    user_settings = UserSettings(user_id=user.id)
    db.add(user_settings)
    await db.commit()
    await db.refresh(user)

    # 签发 token
    token = create_access_token(user.id, user.email)

    return AuthResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )


async def login_user(db: AsyncSession, email: str, password: str) -> AuthResponse:
    """
    用户登录。

    - 查邮箱 → 验密码 → 签发 JWT
    """
    from fastapi import HTTPException

    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=401, detail="邮箱或密码错误")

    if not verify_password(password, user.hashed_password):
        raise HTTPException(status_code=401, detail="邮箱或密码错误")

    token = create_access_token(user.id, user.email)

    return AuthResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )


async def get_user_by_id(db: AsyncSession, user_id: int) -> User:
    """通过 ID 查询用户。404 若不存在。"""
    from fastapi import HTTPException

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
    return user
