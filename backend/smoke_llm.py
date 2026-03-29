from __future__ import annotations

import json
import sys
from pathlib import Path

from fastapi.testclient import TestClient


# Allow running this script from anywhere (repo root, backend/, etc.)
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402


def _pp(title: str, obj) -> None:
    print(f"\n== {title} ==")
    print(json.dumps(obj, indent=2, default=str))


def main() -> None:
    client = TestClient(app)

    r = client.get("/settings/llm")
    assert r.status_code == 200, r.text
    status = r.json()
    _pp("settings(llm)", status)

    # Basic /chat test (will succeed only if Ollama is running and model exists)
    r = client.post("/chat", json={"message": "Say hello in one sentence."})
    if r.status_code == 200:
        _pp("chat(ok)", r.json())
        return

    # Otherwise, ensure we get a useful error code.
    try:
        detail = r.json().get("detail")
    except Exception:
        detail = r.text

    _pp("chat(error)", {"status_code": r.status_code, "detail": detail})
    assert detail in {
        "llm_unavailable",
        "llm_timeout",
        "llm_model_not_found",
        "llm_not_configured",
        "llm_provider_not_supported",
        "llm_upstream_error",
    }, f"Unexpected error detail: {detail}"


if __name__ == "__main__":
    main()
