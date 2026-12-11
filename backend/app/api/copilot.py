from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_llm_provider
from app.db.database import get_db
from app.models.user import User
from app.schemas.copilot import TodayPrioritiesResponse
from app.services.copilot_service import CopilotService
from app.services.llm_provider import LLMProvider

router = APIRouter(prefix="/copilot", tags=["copilot"])


@router.post("/today-priorities", response_model=TodayPrioritiesResponse)
def today_priorities(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    provider: LLMProvider | None = Depends(get_llm_provider),
):
    """只讀取登入者的待辦；規則排序後由 AI 整理最多三筆行動。"""
    return CopilotService(db, current_user, provider).today_priorities()
