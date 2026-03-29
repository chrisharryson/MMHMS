from __future__ import annotations

from dataclasses import dataclass
import json

import httpx

from app.core.config import settings


@dataclass
class LLMClientError(RuntimeError):
    code: str
    status_code: int = 502
    retry_after_seconds: int | None = None

    def __str__(self) -> str:  # pragma: no cover
        return self.code


def _slim_context(context: dict) -> dict:
    return {
        "derived": context.get("derived"),
        "alerts": (context.get("alerts") or [])[-5:],
        "trend": (context.get("trend") or [])[-10:],
        "explainability": {
            "reasoning": (context.get("explainability") or {}).get("reasoning"),
            "modality_weights": (context.get("explainability") or {}).get("modality_weights"),
            "individual_scores": (context.get("explainability") or {}).get("individual_scores"),
        },
    }


def _build_system_prompt(context: dict) -> str:
    # Keep non-diagnostic / safety constraints explicit.
    # Context contains derived risk levels and aggregated signals only.
    slim = _slim_context(context)
    context_json = json.dumps(slim, ensure_ascii=False)
    return (
        "You are an AI Support Coach for a mental health monitoring demo. "
        "You must be supportive, calm, and practical. You are NOT a doctor/therapist and you must NOT diagnose. "
        "Do not prescribe medications. If the user indicates immediate danger or self-harm intent, "
        "urge them to contact local emergency services or a crisis hotline immediately.\n\n"
        "Use ONLY the provided context signals (risk level, alerts, trends) plus the user's message. "
        "Never claim you saw audio/video. Never mention internal implementation details.\n\n"
        "Output format:\n"
        "1) One short reflection (1-2 sentences).\n"
        "2) 3 practical habits/exercises for today (bullets).\n"
        "3) When to seek professional help urgently (1-2 sentences).\n"
        "4) One-line disclaimer.\n\n"
        f"Context (JSON): {context_json}"
    )


def _ollama_chat(user_message: str, context: dict) -> str:
    base_url = settings.ollama_base_url.rstrip("/")
    model = settings.ollama_model

    if not base_url:
        raise LLMClientError("llm_not_configured", status_code=400)

    # Ollama's /api/chat is local-only by default.
    payload = {
        "model": model,
        "stream": False,
        "messages": [
            {"role": "system", "content": _build_system_prompt(context)},
            {"role": "user", "content": user_message},
        ],
        "options": {
            # Keep responses short and fast.
            "temperature": 0.3,
            "num_predict": 160,
        },
    }

    try:
        with httpx.Client(timeout=httpx.Timeout(30.0)) as client:
            r = client.post(f"{base_url}/api/chat", json=payload)
    except httpx.ConnectError as e:
        raise LLMClientError("llm_unavailable", status_code=503) from e
    except httpx.TimeoutException as e:
        raise LLMClientError("llm_timeout", status_code=504) from e

    # Ollama returns non-2xx with a JSON body like: {"error": "..."}
    if r.status_code >= 400:
        try:
            err = r.json()
            message = str(err.get("error") or "")
        except Exception:
            message = ""

        msg_l = message.lower()
        if "requires more system memory" in msg_l or "more memory" in msg_l and "available" in msg_l:
            raise LLMClientError("llm_insufficient_memory", status_code=503)
        if "model" in msg_l and "not found" in msg_l:
            raise LLMClientError("llm_model_not_found", status_code=502)  # backend proxy error

        raise LLMClientError("llm_upstream_error", status_code=502)

    data = r.json()
    content = (((data or {}).get("message") or {}).get("content") or "").strip()
    if not content:
        raise LLMClientError("llm_empty_response", status_code=502)

    return content


def _ollama_chat_stream(user_message: str, context: dict):
    base_url = settings.ollama_base_url.rstrip("/")
    model = settings.ollama_model

    if not base_url:
        raise LLMClientError("llm_not_configured", status_code=400)

    payload = {
        "model": model,
        "stream": True,
        "messages": [
            {"role": "system", "content": _build_system_prompt(context)},
            {"role": "user", "content": user_message},
        ],
        "options": {
            "temperature": 0.3,
            "num_predict": 160,
        },
    }

    try:
        with httpx.Client(timeout=httpx.Timeout(30.0, read=30.0)) as client:
            with client.stream("POST", f"{base_url}/api/chat", json=payload) as r:
                if r.status_code >= 400:
                    try:
                        err = r.json()
                        message = str(err.get("error") or "")
                    except Exception:
                        message = ""
                    msg_l = message.lower()
                    if "requires more system memory" in msg_l or "more memory" in msg_l and "available" in msg_l:
                        raise LLMClientError("llm_insufficient_memory", status_code=503)
                    if "model" in msg_l and "not found" in msg_l:
                        raise LLMClientError("llm_model_not_found", status_code=502)
                    raise LLMClientError("llm_upstream_error", status_code=502)

                for line in r.iter_lines():
                    if not line:
                        continue
                    try:
                        data = json.loads(line)
                    except Exception:
                        continue
                    if data.get("done"):
                        break
                    content = (((data or {}).get("message") or {}).get("content") or "")
                    if content:
                        yield content
    except httpx.ConnectError as e:
        raise LLMClientError("llm_unavailable", status_code=503) from e
    except httpx.TimeoutException as e:
        raise LLMClientError("llm_timeout", status_code=504) from e


def generate_assistant_reply(*, user_message: str, context: dict) -> str:
    provider = settings.llm_provider

    if provider == "ollama":
        return _ollama_chat(user_message=user_message, context=context)

    # Keep an explicit error so the frontend can show guidance.
    raise LLMClientError("llm_provider_not_supported", status_code=400)


def generate_assistant_reply_stream(*, user_message: str, context: dict):
    provider = settings.llm_provider

    if provider == "ollama":
        return _ollama_chat_stream(user_message=user_message, context=context)

    raise LLMClientError("llm_provider_not_supported", status_code=400)
