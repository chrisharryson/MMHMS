from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any
import uuid


@dataclass
class SessionState:
    session_id: str
    created_at: datetime
    updated_at: datetime
    text_out: dict[str, Any] | None = None
    audio_out: dict[str, Any] | None = None
    video_out: dict[str, Any] | None = None
    fusion_out: dict[str, Any] | None = None

    transcript_text: str = ""
    chat_history: list[dict[str, Any]] = field(default_factory=list)

    trend: list[dict[str, Any]] = field(default_factory=list)
    alerts: list[dict[str, Any]] = field(default_factory=list)

    def touch(self) -> None:
        self.updated_at = datetime.now(timezone.utc)

    def reset(self) -> None:
        self.text_out = None
        self.audio_out = None
        self.video_out = None
        self.fusion_out = None
        self.transcript_text = ""
        self.chat_history = []
        self.trend = []
        self.alerts = []
        self.touch()


class SessionStore:
    def __init__(self) -> None:
        self._sessions: dict[str, SessionState] = {}

    def get_or_create(self, session_id: str) -> SessionState:
        if session_id in self._sessions:
            return self._sessions[session_id]
        now = datetime.now(timezone.utc)
        state = SessionState(session_id=session_id, created_at=now, updated_at=now)
        self._sessions[session_id] = state
        return state

    def create(self) -> SessionState:
        session_id = uuid.uuid4().hex
        now = datetime.now(timezone.utc)
        state = SessionState(session_id=session_id, created_at=now, updated_at=now)
        self._sessions[session_id] = state
        return state

    def get(self, session_id: str) -> SessionState:
        if session_id not in self._sessions:
            raise KeyError("session_not_found")
        return self._sessions[session_id]

    def upsert(self, state: SessionState) -> None:
        self._sessions[state.session_id] = state

    def delete(self, session_id: str) -> None:
        self._sessions.pop(session_id, None)

    def list(self) -> list[SessionState]:
        return sorted(self._sessions.values(), key=lambda s: s.created_at, reverse=True)


session_store = SessionStore()


DEFAULT_SESSION_ID = "default"


def get_default_session() -> SessionState:
    return session_store.get_or_create(DEFAULT_SESSION_ID)


def get_session(session_id: str) -> SessionState:
    return session_store.get_or_create(session_id)
