from __future__ import annotations

from fastapi import APIRouter

from app.api.routes_analysis import router as analysis_router
from app.api.routes_chat import router as chat_router
from app.api.routes_stream import router as stream_router
from app.api.routes_settings import router as settings_router


api_router = APIRouter()

# Minimal API surface:
# - GET /snapshot
# - POST /analyze/text
# - POST /stream/audio, /stream/video
# - POST /chat
# - GET/POST /settings/gemini
api_router.include_router(analysis_router, prefix="", tags=["analysis"])
api_router.include_router(stream_router, prefix="", tags=["stream"])
api_router.include_router(chat_router, prefix="", tags=["chat"])
api_router.include_router(settings_router, prefix="/settings", tags=["settings"])
