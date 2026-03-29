from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class SessionCreateResponse(BaseModel):
    session_id: str
    created_at: datetime


class TextAnalyzeRequest(BaseModel):
    session_id: str
    text: str


class TextIngestRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)


class FileAnalyzeResponse(BaseModel):
    session_id: str
    modality: Literal["text", "audio", "video"]
    result: dict[str, Any]


class FusionRequest(BaseModel):
    session_id: str


class FusionResponse(BaseModel):
    session_id: str
    fusion: dict[str, Any]


class ContextResponse(BaseModel):
    session_id: str
    context: dict[str, Any]


class LiveSnapshot(BaseModel):
    session_id: str | None = None
    updated_at: datetime | None = None
    transcript_text: str | None = None
    chat_history: list[dict[str, Any]] | None = None
    text: dict[str, Any] | None = None
    audio: dict[str, Any] | None = None
    video: dict[str, Any] | None = None
    fusion: dict[str, Any] | None = None
    derived: dict[str, Any] | None = None
    trend: list[dict[str, Any]] | None = None
    alerts: list[dict[str, Any]] | None = None
    explainability: dict[str, Any] | None = None


class SessionSummary(BaseModel):
    session_id: str
    created_at: datetime
    updated_at: datetime


class SessionsListResponse(BaseModel):
    sessions: list[SessionSummary]


class SessionResetResponse(BaseModel):
    session_id: str
    updated_at: datetime

class LLMSettingsStatus(BaseModel):
    configured: bool
    source: Literal["env", "none", "local"]
    provider: Literal["ollama"] | str
    model: str
    base_url: str | None = None


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


class ChatResponse(BaseModel):
    reply: str
    safety: dict[str, Any]
