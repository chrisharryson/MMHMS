# MMHMS Backend (FastAPI)

## Run

```powershell
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

## Endpoints

- `GET /health`
- `GET /settings/gemini`
- `POST /settings/gemini`
- `GET /snapshot`
- `POST /analyze/text`
- `POST /stream/audio` (multipart)
- `POST /stream/video` (multipart)
- `POST /chat`
