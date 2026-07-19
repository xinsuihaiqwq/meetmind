"""
文件上传 API — 支持文件/音频/纯文本三种输入模式。
"""

import logging
from datetime import date, time

from fastapi import APIRouter, Depends, File, Form, UploadFile, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.dependencies import get_current_user
from app.models.user import User
from app.models.meeting import Meeting
from app.services.upload_service import save_uploaded_file
from app.schemas.meeting import MeetingResponse
from app.utils.text_utils import clean_meeting_text

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Upload"])


class TextUploadRequest(BaseModel):
    """纯文本输入请求。"""
    title: str = Field(..., min_length=1, max_length=255)
    meeting_date: str = Field(..., description="YYYY-MM-DD")
    raw_text: str = Field(..., min_length=1, description="会议全文")
    meeting_type: str = "其他"
    start_time: str | None = None
    end_time: str | None = None
    host: str | None = None


@router.post("/upload-text", response_model=MeetingResponse)
async def upload_text(
    req: TextUploadRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    直接输入会议文本创建会议。

    适用于已有会议文字记录，不想上传文件的场景。
    """
    try:
        parsed_date = date.fromisoformat(req.meeting_date)
    except ValueError:
        raise HTTPException(status_code=400, detail="日期格式错误，应为 YYYY-MM-DD")

    parsed_start = _parse_time(req.start_time) if req.start_time else None
    parsed_end = _parse_time(req.end_time) if req.end_time else None

    text = clean_meeting_text(req.raw_text)

    meeting = Meeting(
        user_id=current_user.id,
        title=req.title,
        meeting_date=parsed_date,
        meeting_type=req.meeting_type,
        start_time=parsed_start,
        end_time=parsed_end,
        host=req.host,
        source_type="text",
        source_filename=None,
        raw_text=text,
        status="uploaded",
    )
    db.add(meeting)
    await db.commit()
    await db.refresh(meeting)

    logger.info(f"Text meeting created: id={meeting.id}, text_len={len(text)}")
    return MeetingResponse.model_validate(meeting)


@router.post("/upload", response_model=MeetingResponse)
async def upload_file(
    file: UploadFile = File(..., description="会议文件"),
    title: str = Form(..., description="会议标题"),
    meeting_date: str = Form(..., description="会议日期 YYYY-MM-DD"),
    meeting_type: str = Form("其他"),
    start_time: str | None = Form(None, description="开始时间 HH:MM"),
    end_time: str | None = Form(None, description="结束时间 HH:MM"),
    host: str | None = Form(None, description="主持人"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """上传文件（音频/文本/docx/聊天记录）。"""
    try:
        parsed_date = date.fromisoformat(meeting_date)
    except ValueError:
        raise HTTPException(status_code=400, detail="日期格式错误，应为 YYYY-MM-DD")

    parsed_start = _parse_time(start_time) if start_time else None
    parsed_end = _parse_time(end_time) if end_time else None

    meeting = await save_uploaded_file(
        db=db, user=current_user, file=file,
        title=title, meeting_date=parsed_date, meeting_type=meeting_type,
        start_time=parsed_start, end_time=parsed_end, host=host,
    )
    return MeetingResponse.model_validate(meeting)


def _parse_time(s: str) -> time | None:
    try:
        return time.fromisoformat(s)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail=f"时间格式错误: {s}，应为 HH:MM 或 HH:MM:SS")
