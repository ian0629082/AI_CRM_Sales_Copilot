"""把既有待跟進分類整理成一封簡短通知；不呼叫 OpenAI。"""

from datetime import date
from email.message import EmailMessage
import smtplib
import ssl

from app.models.lead import Lead
from app.services.follow_up import FollowUpStatus

FollowUpRow = tuple[Lead, FollowUpStatus]
FollowUpGroups = tuple[list[FollowUpRow], list[FollowUpRow], list[FollowUpRow], int]


def render_digest(
    groups: FollowUpGroups,
    *,
    day: date,
    crm_url: str,
    per_group_limit: int = 1,
) -> tuple[str, int]:
    """每組最多列出幾筆；保留總數，避免測試信塞滿假客戶。"""
    if per_group_limit < 1:
        raise ValueError("per_group_limit 必須大於 0")

    viewing, new, due, _muted_count = groups
    sections = (
        ("明日帶看待確認", viewing),
        ("新進未聯絡", new),
        ("到期跟進", due),
    )
    total = sum(len(rows) for _, rows in sections)
    lines = [f"{day.isoformat()} 待跟進摘要", f"今天共有 {total} 筆待辦。", ""]
    if not total:
        lines.append("今天沒有需要跟進的客戶。")

    for title, rows in sections:
        if not rows:
            continue
        lines.append(f"{title}（{len(rows)} 筆）")
        for lead, status in rows[:per_group_limit]:
            lines.append(f"- {lead.name}：{status.reason}")
            lines.append(f"  {crm_url.rstrip('/')}/leads/{lead.id}")
        remaining = len(rows) - per_group_limit
        if remaining > 0:
            lines.append(f"  另有 {remaining} 筆，請到 CRM 查看。")
        lines.append("")

    lines.append("此信僅供業務查看；客戶完整資料請登入 CRM。")
    return "\n".join(lines), total


def send_gmail_digest(*, sender: str, app_password: str, recipient: str, day: date, body: str) -> None:
    """透過 Gmail SMTP STARTTLS 寄送；憑證僅從環境設定取得。"""
    if not sender or not app_password or not recipient:
        raise ValueError("缺少 Gmail 寄件帳號、應用程式密碼或收件信箱")
    message = EmailMessage()
    message["Subject"] = f"[AI CRM] {day.isoformat()} 待跟進摘要"
    message["From"] = sender
    message["To"] = recipient
    message.set_content(body)

    with smtplib.SMTP("smtp.gmail.com", 587, timeout=30) as smtp:
        smtp.starttls(context=ssl.create_default_context())
        smtp.login(sender.strip(), app_password.replace(" ", "").strip())
        smtp.send_message(message)
