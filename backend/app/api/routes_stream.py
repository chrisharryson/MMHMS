from __future__ import annotations

from pathlib import Path
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.api.deps import get_session_state
from app.services.context_builder import append_trend_point, build_context, refresh_alerts
from app.services.media_pipeline import ingest_audio_file, ingest_video_file
from app.services.ml_runtime import infer_fusion
from app.schemas import LiveSnapshot
from app.services.session_store import SessionState


router = APIRouter()


def _save_upload(session_id: str, upload: UploadFile, suffix_fallback: str) -> str:
    base = Path(__file__).resolve().parents[3] / "backend" / ".data" / "uploads" / session_id
    base.mkdir(parents=True, exist_ok=True)

    suffix = Path(upload.filename or "").suffix or suffix_fallback
    filename = f"{uuid.uuid4().hex}{suffix}"
    path = base / filename
    path.write_bytes(upload.file.read())
    return str(path)


@router.post("/stream/audio", response_model=LiveSnapshot)
async def stream_audio_chunk(file: UploadFile = File(...), state: SessionState = Depends(get_session_state)) -> LiveSnapshot:
    saved = _save_upload(state.session_id, file, suffix_fallback=".webm")
    try:
        result = ingest_audio_file(saved)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"audio_ingest_failed: {e}")

    state.audio_out = result.analysis
    state.touch()

    text_out = state.text_out or {"error": "missing_text", "confidence": 0.0}
    audio_out = state.audio_out or {"error": "missing_audio", "confidence": 0.0}
    video_out = state.video_out or {"error": "missing_video", "confidence": 0.0}
    state.fusion_out = infer_fusion(text_out=text_out, audio_out=audio_out, video_out=video_out)
    append_trend_point(state)
    refresh_alerts(state)
    state.touch()

    ctx = build_context(state)
    signals = ctx.get("signals") or {}
    return LiveSnapshot(
        session_id=state.session_id,
        updated_at=state.updated_at,
        text=signals.get("text"),
        audio=signals.get("audio"),
        video=signals.get("video"),
        fusion=ctx.get("fusion"),
        derived=ctx.get("derived"),
        trend=ctx.get("trend"),
        alerts=ctx.get("alerts"),
        explainability=ctx.get("explainability"),
    )


@router.post("/stream/video", response_model=LiveSnapshot)
async def stream_video_chunk(file: UploadFile = File(...), state: SessionState = Depends(get_session_state)) -> LiveSnapshot:
    saved = _save_upload(state.session_id, file, suffix_fallback=".webm")
    try:
        result = ingest_video_file(saved)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"video_ingest_failed: {e}")

    state.video_out = result.analysis
    state.touch()

    text_out = state.text_out or {"error": "missing_text", "confidence": 0.0}
    audio_out = state.audio_out or {"error": "missing_audio", "confidence": 0.0}
    video_out = state.video_out or {"error": "missing_video", "confidence": 0.0}
    state.fusion_out = infer_fusion(text_out=text_out, audio_out=audio_out, video_out=video_out)
    append_trend_point(state)
    refresh_alerts(state)
    state.touch()

    ctx = build_context(state)
    signals = ctx.get("signals") or {}
    return LiveSnapshot(
        session_id=state.session_id,
        updated_at=state.updated_at,
        text=signals.get("text"),
        audio=signals.get("audio"),
        video=signals.get("video"),
        fusion=ctx.get("fusion"),
        derived=ctx.get("derived"),
        trend=ctx.get("trend"),
        alerts=ctx.get("alerts"),
        explainability=ctx.get("explainability"),
    )
