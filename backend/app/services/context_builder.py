from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.services.session_store import SessionState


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


def _alerts_from_fusion(fusion: dict[str, Any] | None) -> list[dict[str, Any]]:
    if not fusion or "risk_score" not in fusion:
        return []

    score = float(fusion.get("risk_score") or 0)
    risk_level = _risk_level_from_score(score)

    alerts: list[dict[str, Any]] = []
    if risk_level in {"HIGH", "MODERATE"}:
        alerts.append(
            {
                "id": f"risk-{_now_iso()}",
                "severity": "critical" if risk_level == "HIGH" else "warning",
                "title": "Elevated risk signal",
                "message": fusion.get("prediction") or "Fusion indicates elevated risk",
                "at": _now_iso(),
            }
        )
    if fusion.get("confidence", 0) < 0.25:
        alerts.append(
            {
                "id": f"conf-{_now_iso()}",
                "severity": "info",
                "title": "Low confidence",
                "message": "Signals are low-confidence; consider collecting more data.",
                "at": _now_iso(),
            }
        )
    return alerts


def build_context(state: SessionState) -> dict[str, Any]:
    fusion = state.fusion_out or {}
    risk_score = fusion.get("risk_score")
    risk_level = fusion.get("risk_level") or _risk_level_from_score(float(risk_score)) if risk_score is not None else "UNKNOWN"

    ctx: dict[str, Any] = {
        "session": {
            "id": state.session_id,
            "created_at": state.created_at.isoformat(),
            "updated_at": _now_iso(),
        },
        "signals": {
            "text": state.text_out,
            "audio": state.audio_out,
            "video": state.video_out,
        },
        "transcript": state.transcript_text,
        "chat": state.chat_history[-20:],
        "fusion": state.fusion_out,
        "derived": {
            "risk_score": float(risk_score) if risk_score is not None else None,
            "risk_level": risk_level,
            "confidence": float(fusion.get("confidence")) if fusion.get("confidence") is not None else None,
        },
        "trend": state.trend[-120:],
        "alerts": state.alerts[-50:],
        "explainability": {
            "reasoning": fusion.get("reasoning") if isinstance(fusion, dict) else None,
            "modality_weights": fusion.get("modality_weights") if isinstance(fusion, dict) else None,
            "individual_scores": fusion.get("individual_scores") if isinstance(fusion, dict) else None,
        },
    }

    return ctx


def append_trend_point(state: SessionState) -> None:
    fusion = state.fusion_out or {}
    risk_score = fusion.get("risk_score")
    if risk_score is None:
        return

    point = {
        "t": _now_iso(),
        "risk_score": float(risk_score),
        "risk_level": fusion.get("risk_level") or _risk_level_from_score(float(risk_score)),
        "confidence": float(fusion.get("confidence") or 0),
    }
    state.trend.append(point)


def refresh_alerts(state: SessionState) -> None:
    state.alerts.extend(_alerts_from_fusion(state.fusion_out))
