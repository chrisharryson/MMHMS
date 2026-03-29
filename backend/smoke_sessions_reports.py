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

    # List existing sessions
    r = client.get("/sessions")
    assert r.status_code == 200, r.text
    _pp("sessions(list) before", r.json())

    # Create a new session
    r = client.post("/sessions")
    assert r.status_code == 200, r.text
    created = r.json()
    session_id = created["session_id"]
    _pp("sessions(create)", created)

    # Verify current snapshot is session-aware
    r = client.get("/snapshot", headers={"X-MMHMS-Session": session_id})
    assert r.status_code == 200, r.text
    snap = r.json()
    _pp("snapshot(new session)", {"session_id": snap.get("session_id"), "updated_at": snap.get("updated_at")})

    # Export report for this session
    r = client.get(f"/reports/{session_id}/export")
    assert r.status_code == 200, r.text
    report = r.json()
    _pp("reports(export by id)", {"session": report.get("session"), "derived": report.get("derived")})

    # Reset the session
    r = client.post(f"/sessions/{session_id}/reset")
    assert r.status_code == 200, r.text
    _pp("sessions(reset)", r.json())

    # Delete the session
    r = client.delete(f"/sessions/{session_id}")
    assert r.status_code == 200, r.text
    _pp("sessions(delete)", r.json())

    # List again
    r = client.get("/sessions")
    assert r.status_code == 200, r.text
    _pp("sessions(list) after", r.json())


if __name__ == "__main__":
    main()
