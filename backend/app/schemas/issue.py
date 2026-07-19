"""
遗留问题相关 Pydantic schemas。
"""

from datetime import datetime
from pydantic import BaseModel, Field


class IssueResponse(BaseModel):
    """遗留问题响应。"""
    id: int
    meeting_id: int
    content: str
    category: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class IssueUpdate(BaseModel):
    """更新遗留问题请求。"""
    content: str | None = None
    category: str | None = Field(
        None,
        pattern="^(decision_pending|need_discuss|risk|other)$",
    )
    status: str | None = Field(None, pattern="^(open|resolved)$")
