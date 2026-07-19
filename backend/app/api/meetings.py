"""
会议 CRUD API。
"""

import logging
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.dependencies import get_current_user
from app.models.user import User
from app.models.meeting import Meeting
from app.models.action_item import ActionItem
from app.models.issue import Issue
from app.schemas.meeting import (
    MeetingResponse,
    MeetingUpdate,
    MeetingListResponse,
    MeetingListItem,
    MeetingDetailResponse,
)
from app.schemas.action_item import ActionItemResponse
from app.schemas.issue import IssueResponse

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Meetings"])


@router.get("/meeting-types")
async def list_meeting_types(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """获取当前用户使用过的所有会议类型。"""
    result = await db.execute(
        select(Meeting.meeting_type)
        .where(Meeting.user_id == current_user.id)
        .distinct()
        .order_by(Meeting.meeting_type)
    )
    types = [row[0] for row in result.all()]
    defaults = ["项目评审", "周例会", "需求讨论", "技术方案", "客户演示", "其他"]
    return list(dict.fromkeys(defaults + types))  # preserve order, dedupe


@router.get("/insights")
async def ai_insights(
    meeting_ids: str | None = Query(None, description="逗号分隔的会议ID"),
    meeting_type: str | None = Query(None, description="按类型筛选"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """AI 智能分析 — 汇总指定或近期会议，生成洞察和建议。"""
    stmt = select(Meeting).where(Meeting.user_id == current_user.id)
    if meeting_ids:
        ids = [int(x.strip()) for x in meeting_ids.split(",") if x.strip().isdigit()]
        stmt = stmt.where(Meeting.id.in_(ids))
    if meeting_type:
        stmt = stmt.where(Meeting.meeting_type == meeting_type)
    if not meeting_ids:
        stmt = stmt.order_by(Meeting.created_at.desc()).limit(10)
    recent_r = await db.execute(stmt)
    meetings = recent_r.scalars().all()

    if not meetings:
        return {"insights": "暂无会议数据。上传或记录会议后即可生成智能分析。"}

    # 构建分析上下文
    ctx_parts = ["## 近期会议汇总\n"]
    for i, m in enumerate(reversed(meetings), 1):
        ctx_parts.append(f"### {i}. {m.title} ({m.meeting_date})")
        ctx_parts.append(f"状态: {m.status} | 来源: {m.source_type}")
        if m.summary:
            try:
                import json
                s = json.loads(m.summary)
                if s.get("sections", {}).get("decisions"):
                    ctx_parts.append("决策: " + "; ".join(s["sections"]["decisions"][:3]))
            except: pass
        if m.raw_text:
            ctx_parts.append(f"摘要: {m.raw_text[:300]}")
        ctx_parts.append("")

    ctx = "\n".join(ctx_parts)

    prompt = f"""你是资深管理顾问。基于以下会议数据，输出结构化洞察：

{ctx}

请从以下维度分析（用中文，Markdown 格式）：

## 会议效率分析
- 会议频次和时长趋势
- 会议类型分布

## 关键议题
- 反复出现的话题
- 跨会议的主题关联

## 决策与执行
- 已做出的关键决策
- 决策执行情况

## 风险预警
- 未解决的问题
- 潜在风险点

## 改进建议
- 会议效率提升建议
- 行动项跟进建议
- 沟通协作建议

如果数据不足，诚实说明。不编造。"""

    from app.services.llm_service import call_llm
    insights = await call_llm(prompt)
    return {"insights": insights, "meeting_count": len(meetings)}


@router.get("/dashboard")
async def dashboard_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """仪表盘统计：会议数、行动项数、最近会议。"""
    from app.models.action_item import ActionItem

    # 总会议数
    total_r = await db.execute(
        select(func.count()).select_from(Meeting).where(Meeting.user_id == current_user.id)
    )
    total_meetings = total_r.scalar() or 0

    # 本月会议数
    from datetime import date
    today = date.today()
    month_start = date(today.year, today.month, 1)
    month_r = await db.execute(
        select(func.count()).select_from(Meeting).where(
            Meeting.user_id == current_user.id,
            Meeting.created_at >= month_start
        )
    )
    month_meetings = month_r.scalar() or 0

    # 行动项总数
    ai_r = await db.execute(
        select(func.count()).select_from(ActionItem).join(Meeting).where(
            Meeting.user_id == current_user.id
        )
    )
    total_actions = ai_r.scalar() or 0

    # 已完成行动项
    done_r = await db.execute(
        select(func.count()).select_from(ActionItem).join(Meeting).where(
            Meeting.user_id == current_user.id, ActionItem.status == "done"
        )
    )
    done_actions = done_r.scalar() or 0

    return {
        "total_meetings": total_meetings,
        "month_meetings": month_meetings,
        "total_actions": total_actions,
        "done_actions": done_actions,
    }


@router.get("/meetings", response_model=MeetingListResponse)
async def list_meetings(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status_filter: str | None = Query(None, alias="status"),
    source_type: str | None = Query(None),
    meeting_type: str | None = Query(None),
    search: str | None = Query(None),
    sort: str = Query("created_at_desc"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    获取当前用户的会议列表，支持分页、筛选、搜索、排序。
    """
    # 基础查询：仅当前用户
    stmt = select(Meeting).where(Meeting.user_id == current_user.id)

    # 筛选
    if status_filter:
        stmt = stmt.where(Meeting.status == status_filter)
    if source_type:
        stmt = stmt.where(Meeting.source_type == source_type)
    if meeting_type:
        stmt = stmt.where(Meeting.meeting_type == meeting_type)
    if search:
        stmt = stmt.where(Meeting.title.ilike(f"%{search}%"))

    # 排序
    if sort == "created_at_asc":
        stmt = stmt.order_by(Meeting.created_at.asc())
    elif sort == "date_desc":
        stmt = stmt.order_by(Meeting.meeting_date.desc())
    elif sort == "date_asc":
        stmt = stmt.order_by(Meeting.meeting_date.asc())
    else:  # created_at_desc (default)
        stmt = stmt.order_by(Meeting.created_at.desc())

    # 总数
    count_stmt = (
        select(func.count())
        .select_from(Meeting)
        .where(Meeting.user_id == current_user.id)
    )
    if status_filter:
        count_stmt = count_stmt.where(Meeting.status == status_filter)
    if source_type:
        count_stmt = count_stmt.where(Meeting.source_type == source_type)
    if search:
        count_stmt = count_stmt.where(Meeting.title.ilike(f"%{search}%"))

    total_result = await db.execute(count_stmt)
    total = total_result.scalar() or 0

    # 分页
    offset = (page - 1) * page_size
    stmt = stmt.offset(offset).limit(page_size)
    result = await db.execute(stmt)
    meetings = result.scalars().all()

    items = [MeetingListItem.model_validate(m) for m in meetings]

    return MeetingListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/meetings/{meeting_id}", response_model=MeetingDetailResponse)
async def get_meeting(
    meeting_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """获取会议详情，含关联的 Action Items 和 Issues。"""
    meeting = await _get_user_meeting(db, meeting_id, current_user.id)

    # 查关联
    ai_result = await db.execute(
        select(ActionItem).where(ActionItem.meeting_id == meeting_id)
    )
    action_items = [ActionItemResponse.model_validate(ai) for ai in ai_result.scalars().all()]

    iss_result = await db.execute(
        select(Issue).where(Issue.meeting_id == meeting_id)
    )
    issues = [IssueResponse.model_validate(iss) for iss in iss_result.scalars().all()]

    return MeetingDetailResponse(
        meeting=MeetingResponse.model_validate(meeting),
        action_items=action_items,
        issues=issues,
    )


@router.patch("/meetings/{meeting_id}", response_model=MeetingResponse)
async def update_meeting(
    meeting_id: int,
    data: MeetingUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """更新会议元数据（部分更新）。"""
    meeting = await _get_user_meeting(db, meeting_id, current_user.id)

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(meeting, key, value)

    await db.commit()
    await db.refresh(meeting)
    return MeetingResponse.model_validate(meeting)


@router.delete("/meetings/{meeting_id}")
async def delete_meeting(
    meeting_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """删除会议及关联数据（CASCADE）。"""
    meeting = await _get_user_meeting(db, meeting_id, current_user.id)
    await db.delete(meeting)
    await db.commit()
    return {"status": "deleted", "id": meeting_id}


# ── helpers ──
async def _get_user_meeting(db: AsyncSession, meeting_id: int, user_id: int) -> Meeting:
    """获取会议，同时校验归属权。"""
    result = await db.execute(
        select(Meeting).where(Meeting.id == meeting_id, Meeting.user_id == user_id)
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="会议不存在")
    return meeting
