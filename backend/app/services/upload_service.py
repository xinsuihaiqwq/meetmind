"""
上传服务 — 文件保存、类型检测、文本提取、Meeting 创建。
"""

import logging
import shutil
from datetime import date, time
from pathlib import Path

from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.user import User
from app.models.meeting import Meeting
from app.utils import file_utils

logger = logging.getLogger(__name__)
settings = get_settings()


async def save_uploaded_file(
    db: AsyncSession,
    user: User,
    file: UploadFile,
    title: str,
    meeting_date: date,
    meeting_type: str = "其他",
    start_time: time | None = None,
    end_time: time | None = None,
    host: str | None = None,
) -> Meeting:
    """
    保存上传文件并创建 Meeting 记录。

    流程:
    1. 校验文件类型和大小
    2. 保存文件到本地磁盘
    3. 检测 source_type
    4. 文本文件: 提取 raw_text
    5. 音频文件: raw_text 留空（等待转写）
    6. 创建 Meeting 行
    """
    # ── 1. 校验 ──
    filename = file.filename or "unknown"
    if hasattr(file, "size") and file.size is not None:
        file_utils.validate_file(filename, file.size)

    # ── 2. 检测类型 ──
    source_type = file_utils.detect_source_type(filename)
    logger.info(f"Upload: {filename} → source_type={source_type} | user={user.id}")

    # ── 3. 创建 Meeting（先获取 ID 用作目录名）──
    meeting = Meeting(
        user_id=user.id,
        title=title,
        meeting_date=meeting_date,
        start_time=start_time,
        end_time=end_time,
        host=host,
        meeting_type=meeting_type,
        source_type=source_type,
        source_filename=filename,
        status="uploaded",
    )
    db.add(meeting)
    await db.flush()  # 获取 meeting.id

    # ── 4. 保存文件到磁盘 ──
    meeting_dir = settings.upload_path / str(user.id) / str(meeting.id)
    meeting_dir.mkdir(parents=True, exist_ok=True)
    file_path = meeting_dir / filename

    content_bytes = await file.read()
    file_path.write_bytes(content_bytes)
    logger.info(f"File saved: {file_path} ({len(content_bytes)} bytes)")

    # ── 5. 文本提取（非音频文件）──
    if source_type == "text":
        meeting.raw_text = file_utils.extract_text_from_txt(file_path)
    elif source_type == "docx":
        meeting.raw_text = file_utils.extract_text_from_docx(file_path)
    elif source_type in ("wechat", "feishu", "tencent_meeting"):
        meeting.raw_text = file_utils.extract_text_from_chat(file_path, source_type)
        # 聊天记录：尝试从内容重新识别更精准的类型
        detected = _detect_chat_platform(Path(file_path))
        if detected:
            meeting.source_type = detected
    # audio: raw_text 留空

    # 文本清洗
    if meeting.raw_text:
        from app.utils.text_utils import clean_meeting_text
        meeting.raw_text = clean_meeting_text(meeting.raw_text)

    await db.commit()
    await db.refresh(meeting)

    logger.info(
        f"Meeting created: id={meeting.id} | "
        f"raw_text_len={len(meeting.raw_text or '')} | status={meeting.status}"
    )
    return meeting


def _detect_chat_platform(filepath: Path) -> str | None:
    """
    通过 JSON 内容检测聊天平台。

    Returns:
        "wechat" | "feishu" | "tencent_meeting" | None
    """
    if filepath.suffix.lower() != ".json":
        return None
    try:
        import json
        data = json.loads(filepath.read_text(encoding="utf-8"))
        if not isinstance(data, list) or len(data) == 0:
            return None
        first = data[0]
        if "msg" in first:
            return "wechat"
        if "body" in first or "sender" in first:
            return "feishu"
        if "nick_name" in first:
            return "tencent_meeting"
    except Exception:
        pass
    return None
