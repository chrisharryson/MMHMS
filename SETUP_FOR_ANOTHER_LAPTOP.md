# MMHMS Setup Guide (Another Laptop)

This guide helps another user run MMHMS on a fresh machine.

## 1. What To Share

Share the full `MMHMS` folder (zip is fine), including:
- `backend/`
- `frontend/`
- `models/`
- `utils/`
- `weights/` (if you want custom trained weights to be used)
- `fusion.py`
- `requirements.txt`

Avoid sharing local env folders:
- `venv/`
- `__pycache__/`
- `frontend/node_modules/`

## 2. Prerequisites

Install these first:
- Python 3.10+ (3.10/3.11 recommended)
- Node.js 18+ (includes npm)
- Git (optional, only if cloning repo)

Optional but recommended:
- Ollama (for local AI Support Coach): https://ollama.com

## 3. Open Project

Open terminal in the project root:

```powershell
cd C:\path\to\MMHMS
```

## 4. Create and Activate Python Virtual Environment

```powershell
py -3 -m venv venv
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
```

## 5. Install Python Dependencies

Install backend API dependencies:

```powershell
python -m pip install -r backend\requirements.txt
```

Install ML/research dependencies used by models:

```powershell
python -m pip install -r requirements.txt
```

## 6. Configure Backend Environment

Create backend `.env` from example:

```powershell
Copy-Item backend\.env.example backend\.env -Force
```

Default values in `.env` are already suitable for local run:
- `LLM_PROVIDER=ollama`
- `OLLAMA_BASE_URL=http://127.0.0.1:11434`
- `OLLAMA_MODEL=qwen2.5:1.5b-instruct`

## 7. (Optional) Start Ollama Model

If using AI coach features:

```powershell
ollama pull qwen2.5:1.5b-instruct
```

Then run Ollama app/service so it listens on `127.0.0.1:11434`.

## 8. Install Frontend Dependencies

In a new terminal from project root:

```powershell
npm --prefix frontend install
```

## 9. Start Servers

Use two terminals.

### Terminal 1: Backend (FastAPI)

```powershell
cd C:\path\to\MMHMS
.\venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

### Terminal 2: Frontend (Vite)

```powershell
cd C:\path\to\MMHMS
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

## 10. Verify App

- Backend health: http://127.0.0.1:8000/health
- Backend docs: http://127.0.0.1:8000/docs
- Frontend app: http://127.0.0.1:5173

## 11. Common Issues and Fixes

### A) `uvicorn` command fails
Use the exact command from project root:

```powershell
python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

### B) PowerShell blocks activation script

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

### C) Frontend fails due to missing packages

```powershell
npm --prefix frontend install
```

### D) AI Coach not responding
- Ensure Ollama is installed and running.
- Ensure model is pulled:
  - `ollama pull qwen2.5:1.5b-instruct`
- Verify backend env file at `backend/.env`.

### E) Model file warnings (`weights/*` not found)
This is expected if custom model checkpoints are not shared. The app will fall back to pretrained models where supported.

## 12. Quick Copy-Paste Startup (After First-Time Setup)

### Backend terminal:

```powershell
cd C:\path\to\MMHMS
.\venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

### Frontend terminal:

```powershell
cd C:\path\to\MMHMS
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

---

If the other user has low RAM, keep Ollama model as `qwen2.5:1.5b-instruct`.
