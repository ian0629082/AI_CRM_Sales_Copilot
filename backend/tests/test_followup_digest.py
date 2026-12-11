"""通知自動化只寄必要資訊；重跑和寄送失敗都不應產生重複紀錄。"""

from datetime import date
from types import SimpleNamespace

import pytest
from sqlalchemy import select

from app.models import DigestDelivery
from app.services.follow_up import FollowUpBucket, FollowUpStatus
from app.services.followup_digest import render_digest, send_gmail_digest
from scripts import send_followup_digest as digest_script


def _row(lead_id: int, name: str, bucket: FollowUpBucket):
    lead = SimpleNamespace(id=lead_id, name=name, phone="0912345678", raw_requirement="機密需求")
    status = FollowUpStatus(bucket=bucket, days_overdue=0, reason="今天該聯絡")
    return lead, status


def test_digest_limits_examples_and_does_not_include_private_fields():
    groups = (
        [_row(1, "帶看客戶", FollowUpBucket.VIEWING_CONFIRM)],
        [_row(2, "新客戶", FollowUpBucket.NEW_UNCONTACTED)],
        [_row(3, "待聯絡甲", FollowUpBucket.DUE), _row(4, "待聯絡乙", FollowUpBucket.DUE)],
        1,
    )
    body, total = render_digest(groups, day=date(2026, 12, 10), crm_url="https://crm.example")
    assert total == 4
    assert "帶看客戶" in body and "新客戶" in body and "待聯絡甲" in body
    assert "待聯絡乙" not in body
    assert "另有 1 筆" in body
    assert "https://crm.example/leads/3" in body
    assert "0912345678" not in body and "機密需求" not in body


def test_gmail_uses_tls_and_authentication(monkeypatch):
    calls = []

    class FakeSMTP:
        def __init__(self, host, port, timeout):
            calls.append((host, port, timeout))

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def starttls(self, *, context):
            calls.append("tls")

        def login(self, sender, password):
            calls.append((sender, password))

        def send_message(self, message):
            calls.append((message["To"], message.get_content()))

    monkeypatch.setattr("app.services.followup_digest.smtplib.SMTP", FakeSMTP)
    send_gmail_digest(
        sender="sender@example.com",
        app_password="test secret",
        recipient="recipient@example.com",
        day=date(2026, 12, 10),
        body="測試摘要",
    )
    assert calls[0] == ("smtp.gmail.com", 587, 30)
    assert calls[1] == "tls"
    assert calls[2] == ("sender@example.com", "testsecret")
    assert calls[3][0] == "recipient@example.com"


def test_scheduled_mode_is_disabled_by_default(monkeypatch):
    monkeypatch.setattr(digest_script.settings, "FOLLOWUP_AUTOMATION_ENABLED", False)
    assert "未啟用" in digest_script.run("scheduled")


def test_test_send_records_delivery_and_skips_repeat(client, db_session, monkeypatch):
    monkeypatch.setattr(digest_script, "DEMO_EMAIL", "sales.a@example.com")
    monkeypatch.setattr(digest_script, "SessionLocal", lambda: db_session)
    monkeypatch.setattr(digest_script.settings, "FOLLOWUP_TEST_RECIPIENT", "test@example.com")
    monkeypatch.setattr(digest_script.settings, "GMAIL_SENDER_EMAIL", "sender@example.com")
    monkeypatch.setattr(digest_script.settings, "GMAIL_APP_PASSWORD", "fake-password")
    sent = []
    monkeypatch.setattr(digest_script, "send_gmail_digest", lambda **kwargs: sent.append(kwargs))

    day = date(2026, 12, 10)
    assert "已寄送" in digest_script.run("send-test", day=day)
    assert "略過重複" in digest_script.run("send-test", day=day)
    assert len(sent) == 1
    deliveries = db_session.execute(select(DigestDelivery)).scalars().all()
    assert len(deliveries) == 1
    assert deliveries[0].recipient == "test@example.com"


def test_failed_send_does_not_use_up_daily_delivery(client, db_session, monkeypatch):
    monkeypatch.setattr(digest_script, "DEMO_EMAIL", "sales.a@example.com")
    monkeypatch.setattr(digest_script, "SessionLocal", lambda: db_session)
    monkeypatch.setattr(digest_script.settings, "FOLLOWUP_TEST_RECIPIENT", "test@example.com")

    def fail(**_kwargs):
        raise RuntimeError("SMTP 暫時失敗")

    monkeypatch.setattr(digest_script, "send_gmail_digest", fail)
    with pytest.raises(RuntimeError, match="SMTP 暫時失敗"):
        digest_script.run("send-test", day=date(2026, 12, 10))
    assert db_session.execute(select(DigestDelivery)).scalars().all() == []
