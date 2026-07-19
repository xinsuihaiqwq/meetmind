"""
邮件通知服务 — SMTP 异步发送。

ponytail: 首版同步发送（await），不引入 Celery。
         SMTP 耗时通常 <1s，后续异步化用 BackgroundTasks。
"""

import logging

from app.config import get_settings
from app.models.user import User
from app.models.meeting import Meeting

logger = logging.getLogger(__name__)
settings = get_settings()


async def send_summary_ready(meeting: Meeting, user: User):
    """
    发送「会议纪要已就绪」通知邮件。
    仅在用户开启 email_summary 设置时调用。
    """
    subject = f"MeetMind — 会议纪要已就绪：{meeting.title}"
    body = f"""您好 {user.username}，

您于 {meeting.meeting_date} 的会议「{meeting.title}」纪要已生成完毕。

请登录 MeetMind 查看完整纪要。

---
MeetMind — AI 驱动的会议纪要助手
"""
    await _send_email(user.email, subject, body)


async def send_action_deadline_reminder(
    user: User,
    task: str,
    deadline: str,
    owner: str,
):
    """
    发送「行动项即将到期」提醒邮件。
    触发条件: deadline 在 24h 内 + status != done。
    """
    subject = f"MeetMind — 行动项即将到期：{task[:30]}"
    body = f"""您好 {user.username}，

以下行动项即将到期：

  负责人：{owner}
  任务：{task}
  截止时间：{deadline}

请及时处理。

---
MeetMind — AI 驱动的会议纪要助手
"""
    await _send_email(user.email, subject, body)


async def _send_email(to: str, subject: str, body: str):
    """
    通过 SMTP 异步发送邮件。

    ponytail: 若 SMTP 未配置（空 USER），跳过发送并记录日志。
    """
    if not settings.SMTP_USER or not settings.SMTP_PASSWORD:
        logger.info(f"SMTP not configured, skip email to={to} subject={subject}")
        return

    import aiosmtplib
    from email.mime.text import MIMEText

    msg = MIMEText(body, "plain", "utf-8")
    msg["From"] = settings.SMTP_FROM or settings.SMTP_USER
    msg["To"] = to
    msg["Subject"] = subject

    try:
        await aiosmtplib.send(
            msg,
            hostname=settings.SMTP_HOST,
            port=settings.SMTP_PORT,
            username=settings.SMTP_USER,
            password=settings.SMTP_PASSWORD,
            start_tls=True,  # port 587 uses STARTTLS
        )
        logger.info(f"Email sent: to={to} subject={subject}")
    except Exception as e:
        logger.error(f"Email failed: to={to} error={e}")
        # ponytail: 邮件失败不抛异常，不阻断主流程
