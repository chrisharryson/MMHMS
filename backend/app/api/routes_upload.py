from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
import uuid

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.core.paths import ensure_repo_on_path
from app.services.media_pipeline import convert_to_mp4, convert_to_wav_16k_mono
from app.services.ml_runtime import infer_audio, infer_fusion, infer_text, infer_video
from app.schemas import LiveSnapshot

ensure_repo_on_path()
from utils.stt_whisper import speech_to_text  # noqa: E402

router = APIRouter()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _risk_level_from_score(score: float | None) -> str:
    if score is None:
        return "UNKNOWN"
    if score >= 0.70:
        return "HIGH"
    if score >= 0.50:
        return "MODERATE"
    if score >= 0.30:
        return "MILD"
    return "LOW"


def _save_upload(upload: UploadFile, suffix_fallback: str) -> str:
    base = Path(__file__).resolve().parents[3] / "backend" / ".data" / "uploads" / "upload"
    base.mkdir(parents=True, exist_ok=True)

    suffix = Path(upload.filename or "").suffix or suffix_fallback
    filename = f"{uuid.uuid4().hex}{suffix}"
    path = base / filename
    path.write_bytes(upload.file.read())
    return str(path)


@router.post("/upload/video", response_model=LiveSnapshot)
async def upload_video(file: UploadFile = File(...)) -> LiveSnapshot:
    saved = _save_upload(file, suffix_fallback=".webm")
    mp4 = None
    wav = None
    try:
        mp4 = convert_to_mp4(saved)
        wav = convert_to_wav_16k_mono(saved)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"upload_convert_failed: {e}")

    try:
        transcript = speech_to_text(wav) if wav else ""
    except Exception:
        transcript = ""

    text_out = infer_text(transcript) if transcript.strip() else {"error": "missing_text", "confidence": 0.0}
    audio_out = infer_audio(wav) if wav else {"error": "missing_audio", "confidence": 0.0}
    video_out = infer_video(mp4) if mp4 else {"error": "missing_video", "confidence": 0.0}
    fusion_out = infer_fusion(text_out=text_out, audio_out=audio_out, video_out=video_out)

    risk_score = fusion_out.get("risk_score") if isinstance(fusion_out, dict) else None
    risk_level = fusion_out.get("risk_level") if isinstance(fusion_out, dict) else None
    confidence = fusion_out.get("confidence") if isinstance(fusion_out, dict) else None

    result = LiveSnapshot(
        session_id="upload",
        updated_at=_now_iso(),
        transcript_text=transcript or None,
        text=text_out,
        audio=audio_out,
        video=video_out,
        fusion=fusion_out,
        derived={
            "risk_score": float(risk_score) if risk_score is not None else None,
            "risk_level": risk_level or _risk_level_from_score(float(risk_score)) if risk_score is not None else "UNKNOWN",
            "confidence": float(confidence) if confidence is not None else None,
        },
        trend=[],
        alerts=[],
        explainability={
            "reasoning": fusion_out.get("reasoning") if isinstance(fusion_out, dict) else None,
            "modality_weights": fusion_out.get("modality_weights") if isinstance(fusion_out, dict) else None,
            "individual_scores": fusion_out.get("individual_scores") if isinstance(fusion_out, dict) else None,
        },
    )
    for p in [saved, mp4, wav]:
        try:
            if p:
                Path(p).unlink(missing_ok=True)
        except Exception:
            pass

    return result
