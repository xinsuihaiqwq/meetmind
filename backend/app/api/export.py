"""
导出 API — Markdown / Word / PDF 下载。
"""

import logging

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.dependencies import get_user_from_token_or_query
from app.models.user import User
from app.models.meeting import Meeting
from app.models.action_item import ActionItem
from app.models.issue import Issue
from app.services.export_service import export_markdown, export_docx, export_pdf

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Export"])


# MIME types
MIME = {
    "md": "text/markdown; charset=utf-8",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pdf": "application/pdf",
}

# 文件扩展名
EXT = {"md": ".md", "docx": ".docx", "pdf": ".pdf"}


@router.get("/export/md/{meeting_id}")
async def download_markdown(
    meeting_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_user_from_token_or_query),
):
    """下载 Markdown 格式会议纪要。支持 ?token=xxx 免 header 下载。"""
    meeting = await _get_meeting(db, meeting_id, current_user.id)
    content = export_markdown(meeting)
    filename = _safe_filename(meeting.title, "md")

    return Response(
        content=content.encode("utf-8"),
        media_type=MIME["md"],
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/docx/{meeting_id}")
async def download_docx(
    meeting_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_user_from_token_or_query),
):
    """下载 Word (.docx) 格式会议纪要。"""
    meeting = await _get_meeting(db, meeting_id, current_user.id)

    # 查询关联数据
    action_items = await _get_action_items(db, meeting_id)
    issues = await _get_issues(db, meeting_id)

    content = export_docx(meeting, action_items, issues)
    filename = _safe_filename(meeting.title, "docx")

    return Response(
        content=content,
        media_type=MIME["docx"],
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/pdf/{meeting_id}")
async def download_pdf(
    meeting_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_user_from_token_or_query),
):
    """下载 PDF 格式会议纪要。"""
    meeting = await _get_meeting(db, meeting_id, current_user.id)

    action_items = await _get_action_items(db, meeting_id)
    issues = await _get_issues(db, meeting_id)

    content = export_pdf(meeting, action_items, issues)
    filename = _safe_filename(meeting.title, "pdf")

    return Response(
        content=content,
        media_type=MIME["pdf"],
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ── helpers ──
async def _get_meeting(db: AsyncSession, meeting_id: int, user_id: int) -> Meeting:
    result = await db.execute(
        select(Meeting).where(Meeting.id == meeting_id, Meeting.user_id == user_id)
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="会议不存在")
    return meeting


async def _get_action_items(db: AsyncSession, meeting_id: int) -> list[ActionItem]:
    result = await db.execute(
        select(ActionItem).where(ActionItem.meeting_id == meeting_id)
    )
    return list(result.scalars().all())


async def _get_issues(db: AsyncSession, meeting_id: int) -> list[Issue]:
    result = await db.execute(
        select(Issue).where(Issue.meeting_id == meeting_id)
    )
    return list(result.scalars().all())


def _safe_filename(title: str, ext: str) -> str:
    """生成安全文件名。中文用 URL 编码避免 Content-Disposition 头异常。"""
    from urllib.parse import quote

    safe = "".join(c for c in title if c.isalnum() or c in "._- ()（）")
    safe = safe.strip() or "meeting"
    cn = quote("会议纪要")
    return f"{safe}_{cn}{EXT[ext]}"
