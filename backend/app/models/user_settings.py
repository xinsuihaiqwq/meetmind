"""
用户设置 ORM 模型 — 与 User 1:1 关联。
"""

from datetime import datetime
from sqlalchemy import Boolean, DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class UserSettings(Base):
    __tablename__ = "user_settings"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    summary_level: Mapped[str] = mapped_column(String(16), nullable=False, default="detailed")
    auto_action_items: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    speaker_id: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    email_summary: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    email_action_deadline: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    email_weekly_report: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )

    # ── 关联 ──
    user = relationship("User", back_populates="settings")

    def __repr__(self) -> str:
        return f"<UserSettings(user_id={self.user_id}, summary_level={self.summary_level})>"
