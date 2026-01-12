from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import httpx

from app.core.config import Settings


def _secrets_file() -> Path:
    # backend/.secrets/gemini.json
    return Path(__file__).resolve().parents[2] / ".secrets" / "gemini.json"


def store_gemini_api_key(api_key: str) -> None:
    f = _secrets_file()
    f.parent.mkdir(parents=True, exist_ok=True)

    payload = {
        "api_key": api_key,
        "stored_at": datetime.now(timezone.utc).isoformat(),
    }
    f.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def load_stored_gemini_api_key() -> str | None:
    f = _secrets_file()
    if not f.exists():
        return None
    try:
        data = json.loads(f.read_text(encoding="utf-8"))
        k = data.get("api_key")
        if isinstance(k, str) and len(k) >= 10:
            return k
    except Exception:
        return None
    return None


def validate_gemini_api_key(api_key: str) -> bool:
    # Minimal validation: list models with API key.
    # Uses the Generative Language API (key-based), returning 200 on success.
    url = "https://generativelanguage.googleapis.com/v1beta/models"
    try:
        with httpx.Client(timeout=8.0) as client:
            r = client.get(url, params={"key": api_key})
        return r.status_code == 200
    except Exception:
        return False


def get_gemini_status(settings: Settings):
    if settings.gemini_api_key:
        return {
            "configured": True,
            "source": "env",
            "model": settings.gemini_model,
        }

    stored = load_stored_gemini_api_key()
    if stored:
        return {
            "configured": True,
            "source": "stored",
            "model": settings.gemini_model,
        }

    return {
        "configured": False,
        "source": "none",
        "model": settings.gemini_model,
    }
