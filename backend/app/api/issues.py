"""
遗留问题 API。
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.dependencies import get_current_user
from app.models.user import User
from app.models.issue import Issue
from app.models.meeting import Meeting
from app.schemas.issue import IssueResponse, IssueUpdate

router = APIRouter(tags=["Issues"])


@router.get(
    "/meetings/{meeting_id}/issues",
    response_model=list[IssueResponse],
)
async def list_issues(
    meeting_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """获取指定会议的所有遗留问题（已验证会议归属）。"""
    await _check_meeting_owner(db, meeting_id, current_user.id)

    result = await db.execute(
        select(Issue)
        .where(Issue.meeting_id == meeting_id)
        .order_by(Issue.created_at.asc())
    )
    items = result.scalars().all()
    return [IssueResponse.model_validate(item) for item in items]


@router.patch(
    "/issues/{issue_id}",
    response_model=IssueResponse,
)
async def update_issue(
    issue_id: int,
    data: IssueUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """更新遗留问题状态。校验归属权。"""
    result = await db.execute(
        select(Issue).where(Issue.id == issue_id)
    )
    issue = result.scalar_one_or_none()
    if not issue:
        raise HTTPException(status_code=404, detail="遗留问题不存在")

    await _check_meeting_owner(db, issue.meeting_id, current_user.id)

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(issue, key, value)

    await db.commit()
    await db.refresh(issue)
    return IssueResponse.model_validate(issue)


async def _check_meeting_owner(db: AsyncSession, meeting_id: int, user_id: int):
    """校验会议归属。"""
    result = await db.execute(
        select(Meeting).where(Meeting.id == meeting_id)
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="会议不存在")
    if meeting.user_id != user_id:
        raise HTTPException(status_code=403, detail="无权访问该会议")
