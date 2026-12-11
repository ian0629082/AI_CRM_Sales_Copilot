from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_llm_provider
from app.db.database import get_db
from app.models.user import User
from app.schemas.agent import AgentSearchRequest, AgentSearchResponse
from app.services.agent_service import AgentService
from app.services.llm_provider import LLMProvider

router = APIRouter(prefix="/agent", tags=["agent"])


@router.post("/search-leads", response_model=AgentSearchResponse)
def search_leads(
    payload: AgentSearchRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    provider: LLMProvider | None = Depends(get_llm_provider),
):
    return AgentService(db, current_user, provider).search(payload.question)
