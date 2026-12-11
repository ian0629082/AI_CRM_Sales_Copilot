"""Demo 跟進通知自動化；預設只預覽，不會寄信。

使用方式（backend 目錄）：
    python -m scripts.send_followup_digest --mode preview
    python -m scripts.send_followup_digest --mode send-test
    python -m scripts.send_followup_digest --mode scheduled
"""

import argparse
from datetime import date

from sqlalchemy import select

from app.core.clock import local_today
from app.core.config import settings
from app.core.logging import mask_email
from app.db.database import SessionLocal
from app.models import DigestDelivery, User
from app.services.followup_digest import render_digest, send_gmail_digest
from app.services.lead_service import LeadService
from scripts.seed_demo import DEMO_EMAIL

CRM_URL = "https://ai-crm-sales-copilot.vercel.app"


def run(mode: str, *, day: date | None = None) -> str:
    if mode == "scheduled" and not settings.FOLLOWUP_AUTOMATION_ENABLED:
        return "排程寄信未啟用；沒有寄送。"
    if mode not in {"preview", "send-test", "scheduled"}:
        raise ValueError("不支援的執行模式")

    today = day or local_today()
    recipient = settings.FOLLOWUP_TEST_RECIPIENT.strip().lower()
    if mode != "preview" and not recipient:
        raise ValueError("缺少 FOLLOWUP_TEST_RECIPIENT")

    with SessionLocal() as db:
        owner = db.execute(select(User).where(User.email == DEMO_EMAIL)).scalar_one_or_none()
        if owner is None:
            raise RuntimeError("找不到 Demo 帳號，請先建立範例資料")

        groups = LeadService(db, owner).list_follow_ups(today)
        body, total = render_digest(groups, day=today, crm_url=CRM_URL)
        if mode == "preview":
            return f"預覽完成：{total} 筆待辦，寄信功能未執行。"
        if mode == "scheduled" and total == 0:
            return "今天沒有待跟進客戶；沒有寄送。"

        if db.execute(
            select(DigestDelivery).where(
                DigestDelivery.digest_date == today,
                DigestDelivery.recipient == recipient,
            )
        ).scalar_one_or_none():
            return f"{today.isoformat()} 已寄送給 {mask_email(recipient)}，略過重複寄送。"

        # SMTP 成功後才寫紀錄；失敗時不消耗當天的寄送機會。
        send_gmail_digest(
            sender=settings.GMAIL_SENDER_EMAIL,
            app_password=settings.GMAIL_APP_PASSWORD,
            recipient=recipient,
            day=today,
            body=body,
        )
        db.add(DigestDelivery(digest_date=today, recipient=recipient))
        db.commit()
        return f"已寄送 {total} 筆待辦摘要至 {mask_email(recipient)}。"


def main() -> None:
    parser = argparse.ArgumentParser(description="Demo 每日跟進通知")
    parser.add_argument("--mode", choices=("preview", "send-test", "scheduled"), default="preview")
    args = parser.parse_args()
    print(run(args.mode))


if __name__ == "__main__":
    main()
