"""
会议纪要生成编排服务。

流程:
  1. 读取 raw_text + UserSettings
  2. 构建 3 个 Prompt
  3. 并行调用 LLM (summary + action_items + issues)
  4. 解析结果 → 写入 Meeting + ActionItem + Issue
  5. 可选: 发送邮件通知
"""

import asyncio
import json
import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.models.meeting import Meeting
from app.models.action_item import ActionItem
from app.models.issue import Issue
from app.models.user_settings import UserSettings
from app.prompts import build_summary_prompt, build_action_item_prompt, build_issue_prompt
from app.services.llm_service import call_llm_json

logger = logging.getLogger(__name__)


async def generate_summary(meeting: Meeting, db: AsyncSession) -> Meeting:
    """
    为指定会议生成 AI 会议纪要。

    执行步骤:
    1. 读取用户设置（summary_level 详细程度）
    2. 并行调用 3 个 LLM Prompt
    3. 写入 summary JSON + ActionItem 行 + Issue 行
    4. Meeting.status → "done"
    """
    if not meeting.raw_text:
        raise ValueError("会议 raw_text 为空，无法生成纪要")

    # 读取用户设置
    result = await db.execute(
        select(UserSettings).where(UserSettings.user_id == meeting.user_id)
    )
    user_settings = result.scalar_one_or_none()
    summary_level = user_settings.summary_level if user_settings else "detailed"

    raw_text = meeting.raw_text
    logger.info(
        f"Generating summary: meeting_id={meeting.id} "
        f"text_len={len(raw_text)} level={summary_level}"
    )

    # ── 状态 → summarizing ──
    meeting.status = "summarizing"
    await db.commit()

    # ── 并行调用 3 个 LLM Prompt ──
    try:
        summary_result, action_items, issues = await asyncio.gather(
            call_llm_json(build_summary_prompt(raw_text, summary_level)),
            call_llm_json(build_action_item_prompt(raw_text)),
            call_llm_json(build_issue_prompt(raw_text)),
        )
    except Exception as e:
        meeting.status = "error"
        await db.commit()
        logger.error(f"Summary generation failed: meeting_id={meeting.id} error={e}")
        raise RuntimeError(f"LLM 调用失败: {e}")

    # ── 写入数据库 ──
    # 1. Meeting.summary
    meeting.summary = json.dumps(summary_result, ensure_ascii=False)

    # 2. ActionItems（删除旧数据 + 批量插入新数据）
    old_items = await db.execute(
        select(ActionItem).where(ActionItem.meeting_id == meeting.id)
    )
    for old in old_items.scalars().all():
        await db.delete(old)

    for item_data in (action_items if isinstance(action_items, list) else []):
        ai = ActionItem(
            meeting_id=meeting.id,
            owner=item_data.get("owner", "未明确"),
            task=item_data.get("task", ""),
            deadline=item_data.get("deadline", "未明确"),
            priority=item_data.get("priority", "medium"),
            status="pending",
        )
        db.add(ai)

    # 3. Issues（删除旧 + 批量插入）
    old_issues = await db.execute(
        select(Issue).where(Issue.meeting_id == meeting.id)
    )
    for old in old_issues.scalars().all():
        await db.delete(old)

    for issue_data in (issues if isinstance(issues, list) else []):
        iss = Issue(
            meeting_id=meeting.id,
            content=issue_data.get("content", ""),
            category=issue_data.get("category", "other"),
            status="open",
        )
        db.add(iss)

    meeting.status = "done"
    await db.commit()
    await db.refresh(meeting)

    # 发送邮件通知（若用户开启 email_summary）
    try:
        if user_settings and user_settings.email_summary:
            from app.services.email_service import send_summary_ready
            user_result = await db.execute(select(User).where(User.id == meeting.user_id))
            user = user_result.scalar_one_or_none()
            if user:
                await send_summary_ready(meeting, user)
    except Exception as e:
        logger.warning(f"Email notification skipped: {e}")

    logger.info(
        f"Summary done: meeting_id={meeting.id} "
        f"action_items={len(action_items) if isinstance(action_items, list) else 0} "
        f"issues={len(issues) if isinstance(issues, list) else 0}"
    )

    return meeting
