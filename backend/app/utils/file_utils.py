"""
文件工具 — 类型检测、扩展名/MIME 验证、文本提取。
"""

import logging
from pathlib import Path

logger = logging.getLogger(__name__)

# ── 允许的文件类型 ──
ALLOWED_AUDIO_EXT = {".wav", ".mp3", ".m4a", ".flac", ".webm", ".opus"}
ALLOWED_TEXT_EXT = {".txt"}
ALLOWED_DOCX_EXT = {".docx"}
ALLOWED_CHAT_EXT = {".json", ".csv"}

ALLOWED_EXTENSIONS = ALLOWED_AUDIO_EXT | ALLOWED_TEXT_EXT | ALLOWED_DOCX_EXT | ALLOWED_CHAT_EXT

AUDIO_MIME = {
    "audio/wav", "audio/x-wav",
    "audio/mpeg", "audio/mp3",
    "audio/mp4", "audio/x-m4a",
    "audio/flac", "audio/x-flac",
}

MAX_AUDIO_SIZE = 500 * 1024 * 1024   # 500MB
MAX_TEXT_SIZE = 10 * 1024 * 1024      # 10MB


def detect_source_type(filename: str) -> str:
    """
    根据文件名扩展名检测来源类型。

    Returns:
        audio | text | docx | wechat | feishu | tencent_meeting
    """
    ext = Path(filename).suffix.lower()

    if ext in ALLOWED_AUDIO_EXT:
        return "audio"
    if ext in ALLOWED_TEXT_EXT:
        return "text"
    if ext in ALLOWED_DOCX_EXT:
        return "docx"
    if ext in {".json", ".csv"}:
        # 聊天记录：默认 wechat，具体格式由内容解析判定
        return "wechat"

    raise ValueError(f"不支持的文件类型: {ext}")


def validate_file(filename: str, size: int) -> None:
    """
    校验文件类型和大小。

    Raises:
        HTTPException(400): 不支持的类型
        HTTPException(413): 文件过大
    """
    from fastapi import HTTPException

    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"不支持的文件类型: {ext}。支持: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    if ext in ALLOWED_AUDIO_EXT and size > MAX_AUDIO_SIZE:
        raise HTTPException(status_code=413, detail="音频文件不能超过 500MB")

    if ext not in ALLOWED_AUDIO_EXT and size > MAX_TEXT_SIZE:
        raise HTTPException(status_code=413, detail="文本文件不能超过 10MB")


def extract_text_from_txt(filepath: Path) -> str:
    """从 .txt 文件读取文本，尝试 UTF-8 → GBK 解码。"""
    try:
        return filepath.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        logger.warning(f"UTF-8 decode failed for {filepath}, trying GBK")
        return filepath.read_text(encoding="gbk")


def extract_text_from_docx(filepath: Path) -> str:
    """从 .docx 文件提取所有段落文本。"""
    from docx import Document

    doc = Document(str(filepath))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    return "\n".join(paragraphs)


def extract_text_from_chat(filepath: Path, source_type: str) -> str:
    """
    从聊天记录 JSON/CSV 提取文本。

    微信 JSON 格式示例:
        [{"msg": {"content": "...", "sender": "张三", "time": "2025-07-04 10:00"}}, ...]

    飞书 JSON 格式示例:
        [{"sender": {"name": "张三"}, "body": {"content": "..."}, "create_time": "..."}, ...]
    """
    ext = Path(filepath).suffix.lower()

    if ext == ".csv":
        return _extract_from_csv(filepath)

    # JSON: 尝试识别格式
    import json
    raw = filepath.read_text(encoding="utf-8")
    data = json.loads(raw)

    if not isinstance(data, list) or len(data) == 0:
        return raw  # 不是预期的聊天格式，返回原始文本

    first = data[0]

    # 微信格式检测: {"msg": {...}}
    if "msg" in first:
        return _format_wechat(data)
    # 飞书格式检测: {"sender": {...}, "body": {...}}
    if "body" in first or "sender" in first:
        return _format_feishu(data)
    # 腾讯会议: {"nick_name": ..., "text": ...}
    if "nick_name" in first or "text" in first:
        return _format_tencent_meeting(data)

    # 兜底：拼接所有字符串值
    return raw


def _extract_from_csv(filepath: Path) -> str:
    """从 CSV 提取文本。"""
    import csv
    lines = []
    with open(filepath, "r", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for row in reader:
            speaker = row.get("speaker", row.get("发言人", row.get("sender", "")))
            content = row.get("content", row.get("内容", row.get("text", "")))
            time_str = row.get("time", row.get("时间", ""))
            if content:
                prefix = f"[{time_str}] " if time_str else ""
                prefix += f"{speaker}: " if speaker else ""
                lines.append(f"{prefix}{content}")
    return "\n".join(lines)


def _format_wechat(data: list) -> str:
    """格式化企业微信聊天记录。"""
    lines = []
    for item in data:
        msg = item.get("msg", item)
        sender = msg.get("sender", msg.get("sender_name", "未知"))
        content = msg.get("content", msg.get("text", ""))
        time_str = msg.get("time", msg.get("send_time", ""))
        if content:
            prefix = f"[{time_str}] " if time_str else ""
            lines.append(f"{prefix}{sender}: {content}")
    return "\n".join(lines)


def _format_feishu(data: list) -> str:
    """格式化飞书聊天记录。"""
    lines = []
    for item in data:
        sender = item.get("sender", {}).get("name", "未知")
        content = item.get("body", {}).get("content", item.get("text", ""))
        time_str = item.get("create_time", item.get("time", ""))
        if content:
            prefix = f"[{time_str}] " if time_str else ""
            lines.append(f"{prefix}{sender}: {content}")
    return "\n".join(lines)


def _format_tencent_meeting(data: list) -> str:
    """格式化腾讯会议文字记录。"""
    lines = []
    for item in data:
        speaker = item.get("nick_name", item.get("speaker", "未知"))
        content = item.get("text", item.get("content", ""))
        time_str = item.get("time", item.get("send_time", ""))
        if content:
            prefix = f"[{time_str}] " if time_str else ""
            lines.append(f"{prefix}{speaker}: {content}")
    return "\n".join(lines)
