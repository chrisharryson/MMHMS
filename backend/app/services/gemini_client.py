from __future__ import annotations

from typing import Any

import httpx

from app.core.config import settings
from app.services.gemini_secrets import load_stored_gemini_api_key


def _get_api_key() -> str | None:
    return settings.gemini_api_key or load_stored_gemini_api_key()


def generate_assistant_reply(*, user_message: str, context: dict[str, Any]) -> str:
    api_key = _get_api_key()
    if not api_key:
        raise RuntimeError("gemini_not_configured")

    model = settings.gemini_model

    system = (
        "You are an AI health-support assistant. Communicate in a calm, professional, clinician-like tone, "
        "but you are NOT a doctor and must remain strictly non-diagnostic. "
        "Do NOT claim to diagnose conditions, do NOT prescribe medications, and do NOT provide treatment plans. "
        "You may explain possibilities in general terms, suggest coping strategies, and encourage seeking professional help. "
        "If the user indicates self-harm intent, suicidal ideation, or imminent danger, instruct them to contact local emergency services or a crisis hotline immediately. "
        "You should be structured: (1) Brief empathy (2) What the aggregated signals suggest (uncertain, non-diagnostic) "
        "(3) Practical next steps (4) When to seek help urgently (5) A short disclaimer. "
        "You MUST NOT request, infer, or reference raw audio/video/text content. "
        "You only use the provided aggregate context signals."
    )

    safe_context = {
        "risk_level": context.get("derived", {}).get("risk_level"),
        "risk_score": context.get("derived", {}).get("risk_score"),
        "confidence": context.get("derived", {}).get("confidence"),
        "alerts": context.get("alerts", [])[:5],
        "trend": context.get("trend", [])[-10:],
        "explainability": {
            "reasoning": context.get("explainability", {}).get("reasoning"),
            "modality_weights": context.get("explainability", {}).get("modality_weights"),
            "individual_scores": context.get("explainability", {}).get("individual_scores"),
        },
    }

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    payload: dict[str, Any] = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": f"System instructions:\n{system}"},
                    {"text": f"Dashboard context (aggregated, safe):\n{safe_context}"},
                    {"text": f"User message:\n{user_message}"},
                ],
            }
        ],
        "generationConfig": {
            "temperature": 0.5,
            "maxOutputTokens": 500,
        },
    }

    with httpx.Client(timeout=15.0) as client:
        r = client.post(url, params={"key": api_key}, json=payload)
        r.raise_for_status()
        data = r.json()

    # Extract first candidate text
    candidates = data.get("candidates") or []
    if not candidates:
        return "I’m here with you. I couldn’t generate a response right now—please try again."

    parts = (((candidates[0] or {}).get("content") or {}).get("parts") or [])
    text_parts = [p.get("text") for p in parts if isinstance(p, dict) and isinstance(p.get("text"), str)]
    return "\n".join(text_parts).strip() or "I’m here with you. How are you feeling right now?"
