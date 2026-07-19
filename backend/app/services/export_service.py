"""
导出服务 — Markdown / Word (docx) / PDF 生成。
"""

import io
import json
import logging
from pathlib import Path

from app.models.meeting import Meeting
from app.models.action_item import ActionItem
from app.models.issue import Issue

logger = logging.getLogger(__name__)


def export_markdown(meeting: Meeting) -> str:
    """
    导出 Markdown 格式会议纪要。

    优先使用 meeting.summary 中的 markdown 字段，
    若不存在则用 raw_text 作为兜底。
    """
    if meeting.summary:
        try:
            summary = json.loads(meeting.summary)
            md = summary.get("markdown", "")
            if md:
                return md
        except (json.JSONDecodeError, KeyError):
            pass

    # 兜底：raw_text as plain markdown
    text = meeting.raw_text or ""
    return f"# {meeting.title}\n\n{text}"


def export_docx(
    meeting: Meeting,
    action_items: list[ActionItem],
    issues: list[Issue],
) -> bytes:
    """
    导出 Word (.docx) 格式会议纪要。

    结构:
        标题 → 基本信息 → 讨论内容 → 决策 → 风险 → 行动项表格 → 遗留问题
    """
    from docx import Document
    from docx.shared import Inches, Pt
    from docx.enum.text import WD_ALIGN_PARAGRAPH

    doc = Document()

    # 标题
    title = doc.add_heading(meeting.title, level=0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER

    # 基本信息
    doc.add_heading("基本信息", level=1)
    info_table = doc.add_table(rows=0, cols=2)
    info_table.style = "Table Grid"
    info_data = [
        ("日期", str(meeting.meeting_date)),
        ("主持人", meeting.host or "未提及"),
        ("来源类型", meeting.source_type),
    ]
    for label, value in info_data:
        row = info_table.add_row()
        row.cells[0].text = label
        row.cells[1].text = value

    doc.add_paragraph()  # spacing

    # 从 summary JSON 提取结构化内容
    if meeting.summary:
        try:
            summary = json.loads(meeting.summary)
            sections = summary.get("sections", {})

            # 讨论内容
            discussion = sections.get("discussion", [])
            if discussion:
                doc.add_heading("讨论内容", level=1)
                for item in discussion:
                    topic = item.get("topic", "")
                    content = item.get("content", "")
                    doc.add_heading(topic, level=2)
                    doc.add_paragraph(content)

            # 决策
            decisions = sections.get("decisions", [])
            if decisions:
                doc.add_heading("决策事项", level=1)
                for i, d in enumerate(decisions, 1):
                    doc.add_paragraph(f"{i}. {d}")

            # 风险
            risks = sections.get("risks", [])
            if risks:
                doc.add_heading("风险与关注点", level=1)
                for r in risks:
                    doc.add_paragraph(f"• {r}")

        except (json.JSONDecodeError, KeyError):
            pass

    # 行动项表格
    if action_items:
        doc.add_heading("行动项", level=1)
        ai_table = doc.add_table(rows=1, cols=5)
        ai_table.style = "Table Grid"
        headers = ["负责人", "任务", "截止时间", "优先级", "状态"]
        for i, h in enumerate(headers):
            ai_table.rows[0].cells[i].text = h
        for ai in action_items:
            row = ai_table.add_row()
            row.cells[0].text = ai.owner or ""
            row.cells[1].text = ai.task
            row.cells[2].text = ai.deadline or ""
            row.cells[3].text = ai.priority
            row.cells[4].text = ai.status

    # 遗留问题
    if issues:
        doc.add_heading("遗留问题", level=1)
        for iss in issues:
            doc.add_paragraph(f"• [{iss.category}] {iss.content}")

    # 写入 bytes
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    return buf.read()


def export_pdf(
    meeting: Meeting,
    action_items: list[ActionItem],
    issues: list[Issue],
) -> bytes:
    """
    导出 PDF 格式会议纪要。

    ponytail: reportlab 中文需要注册字体。开发期使用内置 Helvetica，
    生产环境需替换为思源黑体或其他中文字体。
    """
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib import colors
    from reportlab.platypus import (
        SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    )

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4)
    styles = getSampleStyleSheet()
    story = []

    # 标题
    story.append(Paragraph(meeting.title, styles["h1"]))
    story.append(Spacer(1, 12))

    # 基本信息
    story.append(Paragraph("基本信息", styles["h2"]))
    info_data = [
        ["日期", str(meeting.meeting_date)],
        ["主持人", meeting.host or "未提及"],
        ["状态", meeting.status],
    ]
    info_table = Table(info_data, colWidths=[100, 400])
    info_table.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("BACKGROUND", (0, 0), (0, -1), colors.lightgrey),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(info_table)
    story.append(Spacer(1, 12))

    # 从 summary 提取
    if meeting.summary:
        try:
            summary = json.loads(meeting.summary)
            sections = summary.get("sections", {})

            decisions = sections.get("decisions", [])
            if decisions:
                story.append(Paragraph("决策事项", styles["h2"]))
                for i, d in enumerate(decisions, 1):
                    story.append(Paragraph(f"{i}. {d}", styles["Normal"]))

            risks = sections.get("risks", [])
            if risks:
                story.append(Paragraph("风险与关注点", styles["h2"]))
                for r in risks:
                    story.append(Paragraph(f"• {r}", styles["Normal"]))

        except (json.JSONDecodeError, KeyError):
            pass

    # 行动项
    if action_items:
        story.append(Paragraph("行动项", styles["h2"]))
        ai_data = [["负责人", "任务", "截止", "优先级"]]
        for ai in action_items:
            ai_data.append([ai.owner or "", ai.task, ai.deadline or "", ai.priority])
        ai_table = Table(ai_data, colWidths=[80, 250, 80, 60])
        ai_table.setStyle(TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
            ("PADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(ai_table)

    doc.build(story)
    buf.seek(0)
    return buf.read()
