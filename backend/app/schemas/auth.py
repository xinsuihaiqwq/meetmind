"""
认证相关 Pydantic schemas。
"""

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    """用户注册请求。"""
    email: EmailStr
    username: str = Field(..., min_length=1, max_length=100, description="显示名称")
    password: str = Field(..., min_length=6, max_length=128, description="密码（6-128字符）")


class LoginRequest(BaseModel):
    """用户登录请求。"""
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    """JWT Token 响应。"""
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    """用户公开信息响应。"""
    id: int
    email: str
    username: str
    avatar_initial: str

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    """登录/注册完整响应。"""
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
