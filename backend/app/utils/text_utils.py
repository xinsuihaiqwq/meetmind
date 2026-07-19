"""
文本工具 — 聊天记录预处理、文本清洗。
"""

import re


def clean_meeting_text(text: str) -> str:
    """
    清洗会议文本。

    - 移除多余空白行
    - 统一换行符
    - 移除控制字符（保留换行和制表符）
    """
    # 统一换行
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    # 移除多余空行（连续 3+ 换行 → 2 换行）
    text = re.sub(r"\n{3,}", "\n\n", text)
    # 移除行首行尾空白
    lines = [line.strip() for line in text.split("\n")]
    text = "\n".join(lines)
    # 移除零宽字符和多余控制字符
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]", "", text)
    return text.strip()


def estimate_duration_from_text(text: str) -> int | None:
    """
    从转写文本估算会议时长（分钟）。

    根据中文字数粗略估算：~200 字/分钟。
    """
    chinese_chars = len(re.findall(r"[一-鿿]", text))
    if chinese_chars == 0:
        return None
    return max(1, round(chinese_chars / 200))


def extract_timestamps(text: str) -> list[str]:
    """
    从文本中提取所有时间戳模式。

    支持: HH:MM, HH:MM:SS, YYYY-MM-DD HH:MM
    """
    patterns = [
        r"\d{2}:\d{2}:\d{2}",
        r"\d{2}:\d{2}",
        r"\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}",
    ]
    results = []
    for pat in patterns:
        results.extend(re.findall(pat, text))
    return results
