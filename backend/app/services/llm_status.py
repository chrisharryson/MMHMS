from __future__ import annotations

import httpx

from app.core.config import Settings


def get_llm_status(settings: Settings) -> dict:
    provider = settings.llm_provider

    if provider == "ollama":
        base_url = (settings.ollama_base_url or "").rstrip("/")
        model = settings.ollama_model
        configured = bool(base_url and model)

        # Lightweight reachability check (best-effort).
        if configured:
            try:
                with httpx.Client(timeout=httpx.Timeout(2.0)) as client:
                    r = client.get(f"{base_url}/api/tags")
                if r.status_code >= 400:
                    configured = False
            except Exception:
                configured = False

        return {
            "configured": configured,
            "source": "local",
            "provider": "ollama",
            "model": model,
            "base_url": base_url,
        }

    return {
        "configured": False,
        "source": "none",
        "provider": provider,
        "model": "",
        "base_url": None,
    }
