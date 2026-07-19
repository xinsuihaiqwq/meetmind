"""
AI 智能体对话 API — 创建/列表/聊天/导出/删除。
"""

import json
import logging

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.dependencies import get_current_user
from app.models.user import User
from app.models.conversation import Conversation, Message

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Conversations"])


# ── Schemas ──
class ConversationResponse(BaseModel):
    id: int
    title: str
    created_at: str
    updated_at: str
    message_count: int = 0
    model_config = {"from_attributes": True}


class MessageResponse(BaseModel):
    id: int
    role: str
    content: str
    files: str | None = None
    created_at: str
    model_config = {"from_attributes": True}


# ── CRUD ──

class CreateRequest(BaseModel):
    title: str = "新对话"


class ChatRequest(BaseModel):
    message: str
    enable_search: bool = False


@router.post("/conversations", response_model=ConversationResponse)
async def create_conversation(
    req: CreateRequest = CreateRequest(),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """创建新对话。"""
    conv = Conversation(user_id=current_user.id, title=req.title)
    db.add(conv)
    await db.commit()
    await db.refresh(conv)
    return _conv_response(conv, 0)


@router.get("/conversations", response_model=list[ConversationResponse])
async def list_conversations(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """获取当前用户所有对话列表。"""
    result = await db.execute(
        select(Conversation)
        .where(Conversation.user_id == current_user.id)
        .order_by(Conversation.updated_at.desc())
    )
    convs = result.scalars().all()

    # Count messages for each
    responses = []
    for c in convs:
        count_r = await db.execute(
            select(func.count()).select_from(Message).where(Message.conversation_id == c.id)
        )
        count = count_r.scalar() or 0
        responses.append(_conv_response(c, count))
    return responses


@router.get("/conversations/{conv_id}", response_model=list[MessageResponse])
async def get_messages(
    conv_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """获取对话的所有消息。"""
    conv = await _get_conv(db, conv_id, current_user.id)
    result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
    )
    return [
        MessageResponse(
            id=m.id, role=m.role, content=m.content,
            files=m.files, created_at=str(m.created_at),
        )
        for m in result.scalars().all()
    ]


@router.delete("/conversations/{conv_id}")
async def delete_conversation(
    conv_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """删除对话及所有消息。"""
    conv = await _get_conv(db, conv_id, current_user.id)
    await db.delete(conv)
    await db.commit()
    return {"status": "deleted", "id": conv_id}


# ── Chat ──

@router.post("/conversations/{conv_id}/chat")
async def chat(
    conv_id: int,
    req: ChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    发送消息并获取 AI 回复。
    req.enable_search=True → DeepSeek 联网搜索。
    """
    conv = await _get_conv(db, conv_id, current_user.id)

    # 存用户消息
    user_msg = Message(conversation_id=conv.id, role="user", content=req.message)
    db.add(user_msg)
    await db.flush()

    # 获取历史消息（最近 20 条，做上下文）
    hist_r = await db.execute(
        select(Message)
        .where(Message.conversation_id == conv.id)
        .order_by(Message.created_at.desc())
        .limit(20)
    )
    history = list(reversed(hist_r.scalars().all()))

    # 构建 LLM 上下文
    context = "你是一个AI智能助手，可以帮助用户处理会议相关的任务。\n\n"
    for m in history[:-1]:  # exclude the just-saved user message
        prefix = "用户" if m.role == "user" else "助手"
        context += f"{prefix}: {m.content}\n"
    context += f"用户: {req.message}\n助手: "

    # 检索知识库
    from app.services.llm_service import call_llm
    from app.services.knowledge_service import search as kb_search
    kb_results = kb_search(req.message, top_k=3)
    if kb_results:
        kb_context = "\\n\\n【知识库参考资料】\\n"
        for r in kb_results:
            kb_context += f"\\n---来自《{r['title']}》---\\n{r['content']}\\n"
        context = kb_context + "\\n\\n" + context
        logger.info(f"Injected {len(kb_results)} knowledge chunks")

    reply = await call_llm(context, enable_search=req.enable_search)

    # 存 AI 回复
    ai_msg = Message(conversation_id=conv.id, role="assistant", content=reply)
    db.add(ai_msg)

    # 自动更新对话标题（用第一条用户消息的前 30 字）
    if conv.title == "新对话":
        conv.title = req.message[:30] + ("..." if len(req.message) > 30 else "")

    await db.commit()
    await db.refresh(user_msg)
    await db.refresh(ai_msg)

    return {
        "user_message": MessageResponse(
            id=user_msg.id, role="user", content=user_msg.content,
            files=user_msg.files, created_at=str(user_msg.created_at),
        ),
        "assistant_message": MessageResponse(
            id=ai_msg.id, role="assistant", content=ai_msg.content,
            files=ai_msg.files, created_at=str(ai_msg.created_at),
        ),
    }


# ── Export ──

@router.get("/conversations/{conv_id}/export")
async def export_conversation(
    conv_id: int,
    format: str = Query("md", pattern="^(md|json)$"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """导出对话（Markdown 或 JSON）。"""
    conv = await _get_conv(db, conv_id, current_user.id)
    result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
    )
    messages = result.scalars().all()

    if format == "json":
        data = [{"role": m.role, "content": m.content, "time": str(m.created_at)} for m in messages]
        content = json.dumps(data, ensure_ascii=False, indent=2)
        return Response(content=content, media_type="application/json",
                        headers={"Content-Disposition": f'attachment; filename="{conv.title}.json"'})

    # Markdown
    lines = [f"# {conv.title}\n"]
    for m in messages:
        role_label = "🧑 用户" if m.role == "user" else "🤖 AI"
        lines.append(f"### {role_label}\n{m.content}\n")
    md = "\n".join(lines)
    return Response(content=md.encode("utf-8"), media_type="text/markdown; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{conv.title}.md"'})


# ── Helper ──
async def _get_conv(db: AsyncSession, conv_id: int, user_id: int) -> Conversation:
    result = await db.execute(
        select(Conversation).where(Conversation.id == conv_id, Conversation.user_id == user_id)
    )
    conv = result.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=404, detail="对话不存在")
    return conv


def _conv_response(c: Conversation, count: int) -> ConversationResponse:
    return ConversationResponse(
        id=c.id, title=c.title,
        created_at=str(c.created_at), updated_at=str(c.updated_at),
        message_count=count,
    )
