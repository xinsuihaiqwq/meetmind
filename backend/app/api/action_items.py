"""
行动项 API。
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.dependencies import get_current_user
from app.models.user import User
from app.models.action_item import ActionItem
from app.models.meeting import Meeting
from app.schemas.action_item import ActionItemResponse, ActionItemUpdate

router = APIRouter(tags=["Action Items"])


@router.get(
    "/meetings/{meeting_id}/action-items",
    response_model=list[ActionItemResponse],
)
async def list_action_items(
    meeting_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """获取指定会议的所有行动项（已验证会议归属）。"""
    await _check_meeting_owner(db, meeting_id, current_user.id)

    result = await db.execute(
        select(ActionItem)
        .where(ActionItem.meeting_id == meeting_id)
        .order_by(ActionItem.created_at.asc())
    )
    items = result.scalars().all()
    return [ActionItemResponse.model_validate(item) for item in items]


@router.patch(
    "/action-items/{item_id}",
    response_model=ActionItemResponse,
)
async def update_action_item(
    item_id: int,
    data: ActionItemUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    更新行动项（状态、负责人、截止日期等）。

    校验：行动项归属的会议必须属于当前用户。
    """
    result = await db.execute(
        select(ActionItem).where(ActionItem.id == item_id)
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="行动项不存在")

    # 校验归属
    await _check_meeting_owner(db, item.meeting_id, current_user.id)

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(item, key, value)

    await db.commit()
    await db.refresh(item)
    return ActionItemResponse.model_validate(item)


async def _check_meeting_owner(db: AsyncSession, meeting_id: int, user_id: int):
    """校验会议归属，404 或 403。"""
    result = await db.execute(
        select(Meeting).where(Meeting.id == meeting_id)
    )
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="会议不存在")
    if meeting.user_id != user_id:
        raise HTTPException(status_code=403, detail="无权访问该会议")
