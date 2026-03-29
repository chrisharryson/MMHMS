from __future__ import annotations

from fastapi import APIRouter

from app.core.config import settings
from app.schemas import LLMSettingsStatus
from app.services.llm_status import get_llm_status


router = APIRouter()


@router.get("/llm", response_model=LLMSettingsStatus)
def get_llm_settings() -> LLMSettingsStatus:
    return get_llm_status(settings)
