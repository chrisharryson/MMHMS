from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from app.schemas import ChatRequest, ChatResponse
from app.services.context_builder import build_context
from app.services.gemini_client import generate_assistant_reply
from app.services.session_store import get_default_session


router = APIRouter()


@router.post("/chat", response_model=ChatResponse)
def chat(payload: ChatRequest) -> ChatResponse:
    state = get_default_session()
    state.chat_history.append(
        {
            "role": "user",
            "text": payload.message,
            "at": datetime.now(timezone.utc).isoformat(),
        }
    )

    context = build_context(state)

    try:
        reply = generate_assistant_reply(user_message=payload.message, context=context)
    except RuntimeError as e:
        if str(e) == "gemini_not_configured":
            raise HTTPException(status_code=400, detail="gemini_not_configured")
        raise
    except Exception:
        raise HTTPException(status_code=502, detail="gemini_upstream_error")

    state.chat_history.append(
        {
            "role": "assistant",
            "text": reply,
            "at": datetime.now(timezone.utc).isoformat(),
        }
    )

    return ChatResponse(
        reply=reply,
        safety={
            "non_diagnostic": True,
            "no_raw_modalities_sent": True,
            "disclaimer": "This assistant is for support and education only, not diagnosis.",
        },
    )
