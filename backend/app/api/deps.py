from __future__ import annotations

from fastapi import Header

from app.services.session_store import DEFAULT_SESSION_ID, SessionState, get_session


def get_session_state(x_mmhms_session: str | None = Header(default=None)) -> SessionState:
    session_id = (x_mmhms_session or "").strip() or DEFAULT_SESSION_ID
    return get_session(session_id)
