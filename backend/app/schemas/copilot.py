from datetime import date

from pydantic import BaseModel, Field


class PriorityLead(BaseModel):
    lead_id: int
    name: str
    score: int
    bucket: str
    reason: str
    score_reasons: list[str]
    action: str


class TodayPrioritiesResponse(BaseModel):
    day: date
    question: str
    overview: str
    priorities: list[PriorityLead]
    total_due: int = Field(ge=0)
    generated_by_ai: bool
