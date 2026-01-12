from __future__ import annotations

from pathlib import Path
import uuid

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.services.context_builder import append_trend_point, build_context, refresh_alerts
from app.services.media_pipeline import ingest_audio_file, ingest_video_file
from app.services.ml_runtime import infer_fusion
from app.schemas import LiveSnapshot
from app.services.session_store import DEFAULT_SESSION_ID, get_default_session


router = APIRouter()


def _save_upload(session_id: str, upload: UploadFile, suffix_fallback: str) -> str:
    base = Path(__file__).resolve().parents[3] / "backend" / ".data" / "uploads" / session_id
    base.mkdir(parents=True, exist_ok=True)

    suffix = Path(upload.filename or "").suffix or suffix_fallback
    filename = f"{uuid.uuid4().hex}{suffix}"
    path = base / filename
    path.write_bytes(upload.file.read())
    return str(path)


def _recompute_fusion() -> None:
    state = get_default_session()

    text_out = state.text_out or {"error": "missing_text", "confidence": 0.0}
    audio_out = state.audio_out or {"error": "missing_audio", "confidence": 0.0}
    video_out = state.video_out or {"error": "missing_video", "confidence": 0.0}

    state.fusion_out = infer_fusion(text_out=text_out, audio_out=audio_out, video_out=video_out)

    append_trend_point(state)
    refresh_alerts(state)

    # state is stored in-memory; no explicit upsert needed for default


def _snapshot() -> LiveSnapshot:
    ctx = build_context(get_default_session())
    signals = ctx.get("signals") or {}
    return LiveSnapshot(
        text=signals.get("text"),
        audio=signals.get("audio"),
        video=signals.get("video"),
        fusion=ctx.get("fusion"),
        derived=ctx.get("derived"),
        trend=ctx.get("trend"),
        alerts=ctx.get("alerts"),
        explainability=ctx.get("explainability"),
    )


@router.post("/stream/audio", response_model=LiveSnapshot)
async def stream_audio_chunk(file: UploadFile = File(...)) -> LiveSnapshot:
    state = get_default_session()
    saved = _save_upload(DEFAULT_SESSION_ID, file, suffix_fallback=".webm")
    try:
        result = ingest_audio_file(saved)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"audio_ingest_failed: {e}")

    state.audio_out = result.analysis
    _recompute_fusion()
    return _snapshot()


@router.post("/stream/video", response_model=LiveSnapshot)
async def stream_video_chunk(file: UploadFile = File(...)) -> LiveSnapshot:
    state = get_default_session()
    saved = _save_upload(DEFAULT_SESSION_ID, file, suffix_fallback=".webm")
    try:
        result = ingest_video_file(saved)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"video_ingest_failed: {e}")

    state.video_out = result.analysis
    _recompute_fusion()
    return _snapshot()
