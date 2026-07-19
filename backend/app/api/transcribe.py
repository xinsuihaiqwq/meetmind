"""
语音转写 API。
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
from app.services import speech_service

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Transcribe"])


@router.post("/transcribe/{meeting_id}", response_model=MeetingResponse)
async def transcribe_meeting(
    meeting_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    触发语音转写（阿里云 Paraformer）。

    前置条件:
        - 会议归属当前用户
        - meeting.source_type == "audio"
        - meeting.status in ("uploaded", "transcribed") — 支持重新转写

    转写完成后:
        - meeting.raw_text = 转写全文
        - meeting.status = "transcribed"
    """
    # 查会议 + 校验归属
    result = await db.execute(
        select(Meeting).where(Meeting.id == meeting_id, Meeting.user_id == current_user.id)
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="会议不存在")

    if meeting.source_type != "audio":
        raise HTTPException(
            status_code=400,
            detail=f"只有音频文件需要转写。当前类型: {meeting.source_type}",
        )

    if meeting.status not in ("uploaded", "transcribed", "error"):
        raise HTTPException(
            status_code=400,
            detail=f"当前状态不支持转写: {meeting.status}",
        )

    # 执行转写
    try:
        meeting.status = "transcribing"
        await db.commit()

        text = await speech_service.transcribe(meeting)

        meeting.raw_text = text
        meeting.status = "transcribed"
        await db.commit()
        await db.refresh(meeting)

        logger.info(f"Transcription complete: meeting_id={meeting.id}, text_len={len(text)}")
        return MeetingResponse.model_validate(meeting)

    except Exception as e:
        meeting.status = "error"
        await db.commit()
        logger.error(f"Transcription failed: meeting_id={meeting.id}, error={e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"转写失败: {str(e)}",
        )
