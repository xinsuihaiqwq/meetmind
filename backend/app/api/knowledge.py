"""
知识库 API — 上传/列表/搜索/删除文档。
"""

import logging
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.dependencies import get_current_user
from app.models.user import User
from app.services import knowledge_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/knowledge", tags=["Knowledge"])


@router.post("/upload")
async def upload_knowledge(
    file: UploadFile = File(...),
    title: str = Form(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """上传文档到知识库。支持 txt/pdf/docx/md。"""
    if not file.filename:
        raise HTTPException(400, "文件名不能为空")

    # 保存临时文件
    import tempfile, os
    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(await file.read())
        tmp_path = tmp.name

    try:
        text = knowledge_service.extract_file_text(Path(tmp_path))
        count = knowledge_service.add_document(title, text, source=file.filename)
        return {"title": title, "chunks": count, "filename": file.filename}
    except Exception as e:
        raise HTTPException(400, f"文档处理失败: {e}")
    finally:
        os.unlink(tmp_path)


@router.get("/list")
async def list_knowledge(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """列出知识库中所有文档。"""
    return knowledge_service.list_documents()


@router.get("/search")
async def search_knowledge(
    q: str = Query(..., min_length=1),
    top_k: int = Query(5, ge=1, le=10),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """搜索知识库。"""
    return knowledge_service.search(q, top_k)


@router.delete("/{title}")
async def delete_knowledge(
    title: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """删除指定标题的知识库文档。"""
    ok = knowledge_service.delete_document(title)
    if not ok:
        raise HTTPException(404, "文档不存在")
    return {"status": "deleted"}
