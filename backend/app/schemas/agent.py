from pydantic import BaseModel, Field


class AgentSearchRequest(BaseModel):
    question: str = Field(min_length=3, max_length=200)


class AgentLead(BaseModel):
    lead_id: int
    name: str
    score: int
    status: str
    location: str | None
    budget_max: int | None
    follow_up_reason: str | None
    score_reasons: list[str]


class AgentSearchResponse(BaseModel):
    question: str
    overview: str
    leads: list[AgentLead]
    total_matches: int = Field(ge=0)
    api_calls_used: int = Field(ge=0)
