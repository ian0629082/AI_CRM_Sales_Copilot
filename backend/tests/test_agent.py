"""Agent 必須真的呼叫工具，並只查登入者資料。"""

import json

import pytest
from sqlalchemy import select

from app.api.deps import get_llm_provider
from app.core.config import settings
from app.main import app
from app.models import AgentApiCall
from app.services.llm_provider import AgentToolCall, AgentTurn

URL = "/api/v1/agent/search-leads"


class FakeAgentProvider:
    def __init__(self):
        self.calls = []
        self.tool_output = None

    @property
    def model_name(self):
        return "fake-agent"

    def agent_turn(self, messages, tools, *, require_tool=False):
        self.calls.append((messages.copy(), require_tool))
        if require_tool:
            args = {"location": "北屯", "budget_max": 20000000, "due_only": False, "min_score": None, "status": None}
            return AgentTurn(None, [AgentToolCall("call_1", "search_leads", json.dumps(args))],
                             {"role": "assistant", "content": None, "tool_calls": [{"id": "call_1", "type": "function", "function": {"name": "search_leads", "arguments": json.dumps(args)}}]}, "fake-agent")
        self.tool_output = messages[-1]["content"]
        return AgentTurn("找到符合條件的客戶。", [], {"role": "assistant", "content": "找到符合條件的客戶。"}, "fake-agent")


@pytest.fixture
def provider(client):
    fake = FakeAgentProvider()
    app.dependency_overrides[get_llm_provider] = lambda: fake
    yield fake
    app.dependency_overrides.pop(get_llm_provider, None)


def add_lead(client, name, location, budget):
    response = client.post("/api/v1/leads", json={"name": name, "location": location, "budget_max": budget})
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_requires_login(anon_client):
    assert anon_client.post(URL, json={"question": "找北屯客戶"}).status_code == 401


def test_tool_filters_and_keeps_other_users_out(client, other_client, provider):
    mine = add_lead(client, "我的客戶", "北屯區", 18000000)
    add_lead(client, "太貴客戶", "北屯區", 30000000)
    add_lead(other_client, "別人的客戶", "北屯區", 10000000)
    response = client.post(URL, json={"question": "找北屯預算兩千萬以下的客戶"})
    assert response.status_code == 200, response.text
    body = response.json()
    assert [row["lead_id"] for row in body["leads"]] == [mine]
    assert body["api_calls_used"] == 2
    assert "我的客戶" not in provider.tool_output
    assert "別人的客戶" not in provider.tool_output


def test_daily_limit_counts_each_model_call(client, db_session, provider, monkeypatch):
    add_lead(client, "我的客戶", "北屯", 18000000)
    monkeypatch.setattr(settings, "AGENT_DAILY_API_CALL_LIMIT", 2)
    assert client.post(URL, json={"question": "找北屯的客戶"}).status_code == 200
    assert client.post(URL, json={"question": "再找北屯客戶"}).status_code == 429
    assert len(provider.calls) == 2
    assert len(db_session.execute(select(AgentApiCall)).scalars().all()) == 2


def test_global_limit_blocks_other_user(client, other_client, provider, monkeypatch):
    add_lead(client, "甲的客戶", "北屯", 18000000)
    add_lead(other_client, "乙的客戶", "北屯", 18000000)
    monkeypatch.setattr(settings, "AGENT_GLOBAL_DAILY_API_CALL_LIMIT", 2)
    assert client.post(URL, json={"question": "找北屯的客戶"}).status_code == 200
    assert other_client.post(URL, json={"question": "找北屯的客戶"}).status_code == 429
    assert len(provider.calls) == 2


def test_empty_search_does_not_invent_leads(client, provider):
    response = client.post(URL, json={"question": "找北屯預算兩千萬以下的客戶"})
    assert response.status_code == 200
    assert response.json()["leads"] == []
    assert response.json()["total_matches"] == 0


def test_one_remaining_call_blocks_before_start(client, provider, monkeypatch):
    monkeypatch.setattr(settings, "AGENT_DAILY_API_CALL_LIMIT", 1)
    response = client.post(URL, json={"question": "找北屯的客戶"})
    assert response.status_code == 429
    assert provider.calls == []
