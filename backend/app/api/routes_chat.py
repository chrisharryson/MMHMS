from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from app.api.deps import get_session_state
from app.schemas import ChatRequest, ChatResponse
from app.services.context_builder import build_context
from app.services.llm_client import LLMClientError, generate_assistant_reply, generate_assistant_reply_stream
from app.services.session_store import SessionState


router = APIRouter()

AUTO_COACH_TOKEN = "__AUTO_COACH__"
AUTO_COACH_PROMPT = (
    "Please act as a supportive wellbeing coach (not a doctor/therapist). "
    "Using only the latest aggregated analysis signals, give: (1) one short non-diagnostic reflection, "
    "(2) 3 practical habits/exercises I can try today, (3) when to seek urgent help briefly, "
    "(4) a one-line disclaimer. Keep it concise."
)


@router.post("/chat", response_model=ChatResponse)
def chat(payload: ChatRequest, state: SessionState = Depends(get_session_state)) -> ChatResponse:
    user_message = payload.message
    store_user_message = True
    if user_message == AUTO_COACH_TOKEN:
        user_message = AUTO_COACH_PROMPT
        store_user_message = False

    if store_user_message:
        state.chat_history.append(
            {
                "role": "user",
                "text": user_message,
                "at": datetime.now(timezone.utc).isoformat(),
            }
        )
        state.touch()

    context = build_context(state)

    try:
        reply = generate_assistant_reply(user_message=user_message, context=context)
    except LLMClientError as e:
        headers = None
        if e.retry_after_seconds is not None:
            headers = {"Retry-After": str(e.retry_after_seconds)}
        raise HTTPException(status_code=e.status_code, detail=e.code, headers=headers)
    except Exception:
        raise HTTPException(status_code=502, detail="llm_upstream_error")

    state.chat_history.append(
        {
            "role": "assistant",
            "text": reply,
            "at": datetime.now(timezone.utc).isoformat(),
        }
    )
    state.touch()

    return ChatResponse(
        reply=reply,
        safety={
            "non_diagnostic": True,
            "no_raw_modalities_sent": True,
            "disclaimer": "This assistant is for support and education only, not diagnosis.",
        },
    )


@router.post("/chat/stream")
def chat_stream(payload: ChatRequest, state: SessionState = Depends(get_session_state)) -> StreamingResponse:
    user_message = payload.message
    store_user_message = True
    if user_message == AUTO_COACH_TOKEN:
        user_message = AUTO_COACH_PROMPT
        store_user_message = False

    if store_user_message:
        state.chat_history.append(
            {
                "role": "user",
                "text": user_message,
                "at": datetime.now(timezone.utc).isoformat(),
            }
        )
        state.touch()

    context = build_context(state)

    try:
        stream_iter = generate_assistant_reply_stream(user_message=user_message, context=context)
    except LLMClientError as e:
        headers = None
        if e.retry_after_seconds is not None:
            headers = {"Retry-After": str(e.retry_after_seconds)}
        raise HTTPException(status_code=e.status_code, detail=e.code, headers=headers)

    def gen():
        buffer = ""
        for chunk in stream_iter:
            buffer += chunk
            yield chunk

        if buffer.strip():
            state.chat_history.append(
                {
                    "role": "assistant",
                    "text": buffer.strip(),
                    "at": datetime.now(timezone.utc).isoformat(),
                }
            )
            state.touch()

    return StreamingResponse(gen(), media_type="text/plain")
