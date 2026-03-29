from __future__ import annotations

from fastapi import APIRouter

from app.api.routes_analysis import router as analysis_router
from app.api.routes_chat import router as chat_router
from app.api.routes_reports import router as reports_router
from app.api.routes_sessions import router as sessions_router
from app.api.routes_stream import router as stream_router
from app.api.routes_upload import router as upload_router
from app.api.routes_settings import router as settings_router


api_router = APIRouter()


api_router.include_router(analysis_router, prefix="", tags=["analysis"])
api_router.include_router(stream_router, prefix="", tags=["stream"])
api_router.include_router(upload_router, prefix="", tags=["upload"])
api_router.include_router(chat_router, prefix="", tags=["chat"])
api_router.include_router(settings_router, prefix="/settings", tags=["settings"])
api_router.include_router(sessions_router, prefix="", tags=["sessions"])
api_router.include_router(reports_router, prefix="", tags=["reports"])
