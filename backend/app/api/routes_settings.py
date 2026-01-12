from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.core.config import settings
from app.schemas import GeminiSettingsRequest, GeminiSettingsStatus
from app.services.gemini_secrets import get_gemini_status, store_gemini_api_key, validate_gemini_api_key


router = APIRouter()


@router.get("/gemini", response_model=GeminiSettingsStatus)
def get_gemini_settings() -> GeminiSettingsStatus:
    return get_gemini_status(settings)


@router.post("/gemini", response_model=GeminiSettingsStatus)
def set_gemini_api_key(payload: GeminiSettingsRequest) -> GeminiSettingsStatus:
    ok = validate_gemini_api_key(payload.api_key)
    if not ok:
        raise HTTPException(status_code=400, detail="gemini_key_invalid")

    store_gemini_api_key(payload.api_key)
    return get_gemini_status(settings)
