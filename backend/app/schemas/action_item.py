"""
行动项相关 Pydantic schemas。
"""

from datetime import datetime
from pydantic import BaseModel, Field


class ActionItemResponse(BaseModel):
    """行动项响应。"""
    id: int
    meeting_id: int
    owner: str | None
    task: str
    deadline: str | None
    priority: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ActionItemUpdate(BaseModel):
    """更新行动项请求。"""
    owner: str | None = Field(None, max_length=100)
    task: str | None = None
    deadline: str | None = Field(None, max_length=100)
    priority: str | None = Field(None, pattern="^(high|medium|low)$")
    status: str | None = Field(None, pattern="^(pending|in_progress|done)$")
