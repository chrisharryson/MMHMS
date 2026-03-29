from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_session_state
from app.services.context_builder import build_context
from app.services.session_store import SessionState, session_store

router = APIRouter()


@router.get("/reports/export", response_model=dict)
def export_current(state: SessionState = Depends(get_session_state)) -> dict:
    ctx = build_context(state)
    return {
        "session": ctx.get("session"),
        "derived": ctx.get("derived"),
        "alerts": ctx.get("alerts"),
        "trend": ctx.get("trend"),
        "explainability": ctx.get("explainability"),
        "signals": ctx.get("signals"),
        "transcript": ctx.get("transcript"),
        "chat": ctx.get("chat"),
        "fusion": ctx.get("fusion"),
    }


@router.get("/reports/{session_id}/export", response_model=dict)
def export_by_id(session_id: str) -> dict:
    sid = (session_id or "").strip()
    if not sid:
        raise HTTPException(status_code=400, detail="invalid_session_id")

    state = session_store.get_or_create(sid)
    ctx = build_context(state)
    return {
        "session": ctx.get("session"),
        "derived": ctx.get("derived"),
        "alerts": ctx.get("alerts"),
        "trend": ctx.get("trend"),
        "explainability": ctx.get("explainability"),
        "signals": ctx.get("signals"),
        "transcript": ctx.get("transcript"),
        "chat": ctx.get("chat"),
        "fusion": ctx.get("fusion"),
    }
