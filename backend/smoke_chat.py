from __future__ import annotations

import json

import httpx


def main() -> None:
    url = "http://127.0.0.1:8000/chat"
    payload = {"message": "Hi. Give me one supportive, non-diagnostic tip for today."}

    with httpx.Client(timeout=30.0) as client:
        r = client.post(url, json=payload)

    print("status=", r.status_code)
    retry_after = r.headers.get("Retry-After")
    if retry_after:
        print("Retry-After=", retry_after)

    try:
        data = r.json()
    except Exception:
        print(r.text)
        raise

    print(json.dumps(data, indent=2))


if __name__ == "__main__":
    main()
