"""
AI 纪要生成 API。
"""

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.dependencies import get_current_user
from app.models.user import User
from app.models.meeting import Meeting
from app.schemas.meeting import MeetingResponse
from app.services.summary_service import generate_summary

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Summarize"])


@router.post("/summarize/{meeting_id}", response_model=MeetingResponse)
async def summarize_meeting(
    meeting_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    触发 AI 分析生成会议纪要。

    前置条件:
        - 会议归属当前用户
        - meeting.raw_text 非空
        - meeting.status in (uploaded, transcribed, done, error)

    流程:
        1. 读取 raw_text + UserSettings.summary_level
        2. 并行调用 3 个 LLM Prompt
        3. 写入 Meeting.summary + ActionItem + Issue
        4. status → "done"
    """
    result = await db.execute(
        select(Meeting).where(Meeting.id == meeting_id, Meeting.user_id == current_user.id)
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="会议不存在")

    if not meeting.raw_text:
        raise HTTPException(
            status_code=400,
            detail="会议还没有文本内容。请先上传文本文件或完成语音转写。",
        )

    if meeting.status not in ("uploaded", "transcribed", "done", "error"):
        raise HTTPException(
            status_code=400,
            detail=f"当前状态不支持生成纪要: {meeting.status}",
        )

    try:
        meeting = await generate_summary(meeting, db)
        return MeetingResponse.model_validate(meeting)

    except Exception as e:
        logger.error(f"Summarize failed: meeting_id={meeting_id} error={e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"纪要生成失败: {str(e)}",
        )
