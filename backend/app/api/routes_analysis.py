from __future__ import annotations

from pathlib import Path
import uuid

from fastapi import APIRouter, Depends

from app.schemas import LiveSnapshot, TextIngestRequest
from app.api.deps import get_session_state
from app.services.context_builder import append_trend_point, refresh_alerts
from app.services.context_builder import build_context
from app.services.ml_runtime import infer_fusion, infer_text
from app.services.session_store import SessionState


router = APIRouter()


def _snapshot_from_state(state: SessionState) -> LiveSnapshot:
    ctx = build_context(state)
    signals = ctx.get("signals") or {}
    return LiveSnapshot(
        session_id=state.session_id,
        updated_at=state.updated_at,
        transcript_text=state.transcript_text,
        chat_history=state.chat_history[-200:],
        text=signals.get("text"),
        audio=signals.get("audio"),
        video=signals.get("video"),
        fusion=ctx.get("fusion"),
        derived=ctx.get("derived"),
        trend=ctx.get("trend"),
        alerts=ctx.get("alerts"),
        explainability=ctx.get("explainability"),
    )


@router.get("/snapshot", response_model=LiveSnapshot)
def snapshot(state: SessionState = Depends(get_session_state)) -> LiveSnapshot:
    return _snapshot_from_state(state)


@router.post("/analyze/text", response_model=LiveSnapshot)
def ingest_text(payload: TextIngestRequest, state: SessionState = Depends(get_session_state)) -> LiveSnapshot:
    state.transcript_text = payload.text
    state.text_out = infer_text(payload.text)
    state.touch()

    text_out = state.text_out or {"error": "missing_text", "confidence": 0.0}
    audio_out = state.audio_out or {"error": "missing_audio", "confidence": 0.0}
    video_out = state.video_out or {"error": "missing_video", "confidence": 0.0}

    state.fusion_out = infer_fusion(text_out=text_out, audio_out=audio_out, video_out=video_out)
    append_trend_point(state)
    refresh_alerts(state)
    state.touch()

    return _snapshot_from_state(state)
