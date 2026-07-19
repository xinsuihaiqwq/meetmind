"""
用户设置相关 Pydantic schemas。
"""

from datetime import datetime
from pydantic import BaseModel, Field


class UserSettingsResponse(BaseModel):
    """用户设置响应。"""
    summary_level: str
    auto_action_items: bool
    speaker_id: bool
    email_summary: bool
    email_action_deadline: bool
    email_weekly_report: bool

    model_config = {"from_attributes": True}


class UserSettingsUpdate(BaseModel):
    """更新用户设置请求。"""
    summary_level: str | None = Field(None, pattern="^(detailed|standard|concise)$")
    auto_action_items: bool | None = None
    speaker_id: bool | None = None
    email_summary: bool | None = None
    email_action_deadline: bool | None = None
    email_weekly_report: bool | None = None
