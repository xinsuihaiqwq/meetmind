"""
会议相关 Pydantic schemas。
"""

from datetime import date, datetime, time
from pydantic import BaseModel, Field

from app.schemas.action_item import ActionItemResponse
from app.schemas.issue import IssueResponse


class MeetingCreate(BaseModel):
    """创建会议请求（对应 POST /upload 的元数据部分）。"""
    title: str = Field(..., min_length=1, max_length=255)
    meeting_date: date
    meeting_type: str = "其他"
    start_time: time | None = None
    end_time: time | None = None
    host: str | None = Field(None, max_length=100)


class MeetingUpdate(BaseModel):
    """更新会议请求。"""
    title: str | None = Field(None, min_length=1, max_length=255)
    meeting_date: date | None = None
    start_time: time | None = None
    end_time: time | None = None
    host: str | None = Field(None, max_length=100)


class MeetingResponse(BaseModel):
    """会议详情响应。"""
    id: int
    user_id: int
    title: str
    meeting_date: date
    meeting_type: str = "其他"
    start_time: time | None = None
    end_time: time | None = None
    host: str | None = None
    participants: str | None = None
    raw_text: str | None = None
    summary: str | None = None
    source_type: str
    source_filename: str | None = None
    status: str
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}


class MeetingListItem(BaseModel):
    """会议列表项（不含 raw_text/summary 大字段）。"""
    id: int
    title: str
    meeting_date: date
    meeting_type: str = "其他"
    start_time: time | None = None
    end_time: time | None = None
    host: str | None = None
    participants: str | None = None
    source_type: str
    source_filename: str | None = None
    status: str
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}


class MeetingListResponse(BaseModel):
    """分页会议列表响应。"""
    items: list[MeetingListItem]
    total: int
    page: int
    page_size: int


class MeetingDetailResponse(BaseModel):
    """会议详情（含 action items 和 issues）。"""
    meeting: MeetingResponse
    action_items: list[ActionItemResponse] = []
    issues: list[IssueResponse] = []

