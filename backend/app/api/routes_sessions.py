from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_session_state
from app.schemas import SessionCreateResponse, SessionResetResponse, SessionsListResponse
from app.services.session_store import DEFAULT_SESSION_ID, SessionState, session_store

router = APIRouter()


@router.post("/sessions", response_model=SessionCreateResponse)
def create_session() -> SessionCreateResponse:
    s = session_store.create()
    return SessionCreateResponse(session_id=s.session_id, created_at=s.created_at)


@router.get("/sessions", response_model=SessionsListResponse)
def list_sessions() -> SessionsListResponse:
    sessions = [
        {"session_id": s.session_id, "created_at": s.created_at, "updated_at": s.updated_at}
        for s in session_store.list()
    ]
    return SessionsListResponse(sessions=sessions)  # type: ignore[arg-type]


@router.get("/sessions/current", response_model=dict)
def current_session(state: SessionState = Depends(get_session_state)) -> dict:
    return {"session_id": state.session_id, "created_at": state.created_at, "updated_at": state.updated_at}


@router.post("/sessions/{session_id}/reset", response_model=SessionResetResponse)
def reset_session(session_id: str) -> SessionResetResponse:
    sid = (session_id or "").strip()
    if not sid:
        raise HTTPException(status_code=400, detail="invalid_session_id")

    state = session_store.get_or_create(sid)
    state.reset()
    return SessionResetResponse(session_id=state.session_id, updated_at=state.updated_at)


@router.delete("/sessions/{session_id}", response_model=dict)
def delete_session(session_id: str) -> dict:
    sid = (session_id or "").strip()
    if not sid or sid == DEFAULT_SESSION_ID:
        raise HTTPException(status_code=400, detail="cannot_delete_default")

    session_store.delete(sid)
    return {"deleted": True, "session_id": sid}
