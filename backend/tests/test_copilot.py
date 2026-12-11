"""Copilot 只能使用登入者的待辦，並在呼叫模型前擋住額度。"""

import json
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.api.deps import get_llm_provider
from app.core.config import settings
from app.main import app
from app.models import CopilotRun, Interaction, InteractionType, Lead
from app.services.llm_provider import LLMResponse

URL = "/api/v1/copilot/today-priorities"


class FakeProvider:
    def __init__(self):
        self.calls = []
        self.wrong_id = False

    @property
    def model_name(self):
        return "fake-copilot"

    def complete_json(self, **kwargs):
        self.calls.append(kwargs)
        candidates = json.loads(kwargs["user_prompt"])["candidates"]
        actions = [
            {"lead_id": c["lead_id"], "action": "先確認今天的待辦並聯絡客戶"}
            for c in candidates
        ]
        if self.wrong_id:
            actions[0]["lead_id"] = 999999
        return LLMResponse(
            content=json.dumps({"overview": "先處理今天的待辦。", "actions": actions}),
            model="fake-copilot",
        )


@pytest.fixture
def fake_provider(client):
    provider = FakeProvider()
    app.dependency_overrides[get_llm_provider] = lambda: provider
    yield provider
    app.dependency_overrides.pop(get_llm_provider, None)


def add_due_lead(client, db_session, name):
    response = client.post("/api/v1/leads", json={"name": name})
    assert response.status_code == 201
    lead_id = response.json()["id"]
    lead = db_session.get(Lead, lead_id)
    lead.created_at = datetime.now(UTC) - timedelta(days=3)
    db_session.commit()
    return lead_id


def test_requires_login(anon_client):
    assert anon_client.post(URL).status_code == 401


def test_empty_list_does_not_call_model(client, fake_provider):
    response = client.post(URL)
    assert response.status_code == 200
    assert response.json()["priorities"] == []
    assert response.json()["generated_by_ai"] is False
    assert fake_provider.calls == []


def test_uses_only_owners_leads_and_rule_evidence(client, other_client, db_session, fake_provider):
    mine = add_due_lead(client, db_session, "我的客戶")
    other = add_due_lead(other_client, db_session, "別人的客戶")
    response = client.post(URL)
    assert response.status_code == 200, response.text
    body = response.json()
    assert [p["lead_id"] for p in body["priorities"]] == [mine]
    assert other not in [p["lead_id"] for p in body["priorities"]]
    assert body["priorities"][0]["reason"]
    sent = fake_provider.calls[0]["user_prompt"]
    assert "我的客戶" not in sent and "別人的客戶" not in sent
    assert db_session.execute(select(CopilotRun)).scalars().first().owner_id == db_session.get(Lead, mine).owner_id


def test_high_score_due_lead_comes_before_older_low_score_new_lead(client, db_session, fake_provider):
    low = add_due_lead(client, db_session, "較早建立")
    response = client.post(
        "/api/v1/leads",
        json={"name": "高意願到期", "budget_max": 20000000, "location": "北屯", "urgency": "HIGH"},
    )
    high = response.json()["id"]
    lead = db_session.get(Lead, high)
    lead.next_follow_up_at = datetime.now(UTC).date() - timedelta(days=1)
    db_session.add(Interaction(lead_id=high, type=InteractionType.CALL, content="已聯繫"))
    db_session.commit()

    result = client.post(URL)
    assert result.status_code == 200, result.text
    assert [item["lead_id"] for item in result.json()["priorities"]] == [high, low]


def test_daily_limit_blocks_before_model(client, db_session, fake_provider, monkeypatch):
    add_due_lead(client, db_session, "待聯絡")
    monkeypatch.setattr(settings, "COPILOT_DAILY_LIMIT", 1)
    assert client.post(URL).status_code == 200
    assert client.post(URL).status_code == 429
    assert len(fake_provider.calls) == 1


def test_global_limit_blocks_another_user_before_model(client, other_client, db_session, fake_provider, monkeypatch):
    add_due_lead(client, db_session, "甲的待辦")
    add_due_lead(other_client, db_session, "乙的待辦")
    monkeypatch.setattr(settings, "COPILOT_GLOBAL_DAILY_LIMIT", 1)
    assert client.post(URL).status_code == 200
    assert other_client.post(URL).status_code == 429
    assert len(fake_provider.calls) == 1


def test_rejects_model_invented_lead_id(client, db_session, fake_provider):
    add_due_lead(client, db_session, "待聯絡")
    fake_provider.wrong_id = True
    assert client.post(URL).status_code == 503
    assert db_session.execute(select(CopilotRun)).scalars().all() == []
