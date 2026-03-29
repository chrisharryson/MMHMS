# 🧠 Multimodal Mental Health Monitoring System (MMHMS)

An AI-powered research prototype that analyzes **text**, **speech**, and **facial expressions** to produce **non-diagnostic** distress/risk indicators using multimodal deep learning.

This repository includes:
- **ML modules (preserved):** `models/`, `utils/`, `fusion.py`, `weights/`
- **Backend API:** FastAPI app in `backend/`
- **Frontend UI:** React + Vite app in `frontend/`
- **Research paper:** `Reports/RESEARCH_PAPER.md`

## ▶️ Run (FastAPI Backend + React Frontend)

This repo includes a full-stack app:

- **Backend**: FastAPI (default `http://127.0.0.1:8000`)
- **Frontend**: React + Vite (default `http://127.0.0.1:5173`)

### Prerequisites

- **Python 3.10+** recommended
- **Node.js 18+**

Notes:
- The live capture/streaming path uses browser-recorded media chunks; the backend may require a working FFmpeg installation (the project also includes `imageio-ffmpeg` to help on many setups).
- Outputs are **non-diagnostic** and intended for research/education only.

### What you can do in the web app

- **Live Capture (Live):** start webcam + mic capture; audio/video are streamed to the backend for rolling analysis.
- **Live Transcript → Metrics (Live):** when browser speech recognition is available, spoken words appear in the text box and drive text analysis (debounced).
- **Dashboard:** view risk trend, alerts, transcript, chat history, and explainability (modality weights / individual scores if available).
- **Assistant + Coach:** local AI support coach (default: Ollama) that generates supportive suggestions from aggregated signals.

### 1) Start the backend (PowerShell)

From the repo root:

```powershell
py -3 -m venv venv

# If script execution is blocked:
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\venv\Scripts\Activate.ps1

python -m pip install -r backend\requirements.txt
python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

Verify it’s up:

- Health: `GET http://127.0.0.1:8000/health`
- API docs: `http://127.0.0.1:8000/docs`

### 2) Start the frontend

In a new terminal:

```powershell
npm --prefix frontend install
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open the app:

- `http://127.0.0.1:5173`

### Pages

- `/` redirects to `/live`
- `/live` **Live**: live webcam+mic capture, live transcript → text analysis (debounced), and a live analysis JSON panel
- `/dashboard` **Dashboard**: risk trend, alerts, transcript, chat history, and explainability visuals
- `/sessions` **Sessions**: session list and reset controls
- `/reports` **Reports**: stored reports and exports
- `/settings` **Settings**: backend/API base and AI (LLM) status

### Core API endpoints

- `GET /health`
- `GET /snapshot`
- `POST /analyze/text`
- `POST /stream/audio`
- `POST /stream/video`
- `GET /settings/llm`
- `POST /chat`

### Free AI backend (recommended): Ollama (local)

This project can run the AI Support Coach for free using a **local LLM via Ollama**.

1) Install Ollama: https://ollama.com

2) Pull a model (recommended default):

```powershell
ollama pull qwen2.5:1.5b-instruct
```

If you have 8GB+ RAM and want higher quality, you can use:

```powershell
ollama pull llama3.1:8b
```

3) Ensure `backend/.env` contains:

```env
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:1.5b-instruct
```

Notes:
- No API key is required.
- If you pick a different model, update `OLLAMA_MODEL`.

### Safety note (important)

- The assistant and UI are intentionally **non-diagnostic**.
- The assistant provides supportive education and next-step suggestions, and includes crisis escalation guidance; it must not be treated as medical advice.

## ✨ Recent Enhancements (System)

### Full-stack upgrade
- Migrated from a prototype UI into a **FastAPI backend + React frontend** while keeping the ML code intact.
- Added a backend `snapshot` state to support dashboarding and live updates.

### Real-time capture + transcript loop
- Browser **MediaRecorder** streams audio/video chunks to the backend (`/stream/audio`, `/stream/video`).
- Optional browser speech recognition populates the **Home** text box so spoken words can be used for metrics.

### Dashboard + explainability
- Added a **Dashboard** with trend visualization, KPI tiles, alerts, transcript, chat history, and fusion explainability (e.g., modality weights).

### AI Support Coach (Home)
- Added an “AI Support Coach” experience that can generate supportive suggestions based on **aggregated analysis signals** (LLM via Ollama).

### 1. **Enhanced Model Architecture** 
- **Audio Model**: Deeper CNN with batch normalization, comprehensive acoustic feature extraction (MFCCs, pitch, energy, voice quality)
- **Text Model**: Fine-tuned emotion classification with linguistic marker extraction (first-person pronouns, negative words, absolutist thinking)
- **Video Model**: ResNet18-based facial emotion recognition with proper face detection using Haar Cascades
- **All models**: Automatic weight loading from `weights/` directory with fallback to pretrained backbones

### 2. **Intelligent Fusion System**
- **Confidence-weighted fusion**: Each modality's contribution weighted by its confidence score
- **Multi-level risk assessment**: LOW → MILD → MODERATE → HIGH with color-coded indicators
- **Detailed reasoning**: Human-readable explanations for predictions
- **Error handling**: Graceful degradation when modalities fail

### 3. **Comprehensive Feature Extraction**

#### Audio Features:
- Prosodic features (pitch, energy, tempo)
- Voice quality indicators (zero-crossing rate, spectral features)
- MFCCs (mel-frequency cepstral coefficients)
- Silence/pause pattern detection

#### Text Features:
- Depression markers (self-focus, negative emotions, death references)
- Linguistic complexity (sentence length, vocabulary diversity)
- Temporal orientation (past/present/future focus)
- Sentiment and emotion classification

#### Video Features:
- Facial emotion recognition (7 emotions: Angry, Disgust, Fear, Happy, Sad, Surprise, Neutral)
- Face detection and tracking across frames
- Eye region analysis
- Facial symmetry computation
- Head pose estimation

### 4. **Web UI/UX (Current App)**
- **Responsive React UI** with Tailwind and reusable UI primitives
- **Live capture panel** (camera + mic) with rolling uploads
- **Dashboard visualizations** (trend chart, KPIs, modality bars)
- **Non-diagnostic messaging** and clearer error states (e.g., LLM unavailable / model missing)

## 📦 Streamlit prototype (legacy)

Earlier versions of this project included a Streamlit UI entrypoint (e.g., `app.py`). In the current repo, the **supported UI** is the FastAPI + React application described above.

The underlying ML modules remain available for research usage via the Python code in `models/` and `fusion.py`.

## 🎯 Usage (Current Web App)

1. Start backend + frontend (see Run steps above).
2. Open `http://127.0.0.1:5173`.
3. On **Live**:
    - Click **Start** in **Live Capture** to stream audio/video.
    - If live transcription is supported by your browser, speak and watch words appear in the text box.
    - Text analysis runs automatically after brief pauses (debounced), or you can click **Analyze Text**.
4. Open **Dashboard** to view trend/alerts/explainability.
5. Use the coach/chat features (powered by the configured local LLM via Ollama).

Notes:
- Text is **not mandatory** for audio/video analysis; fusion will still update with missing text.
- For best results, ensure good lighting and reduce background noise.

## 📊 Model Outputs

### Text Analysis
- Sentiment scores (positive/negative)
- Emotion classification (sadness, fear, anger, joy)
- Linguistic markers (first-person ratio, negative word ratio, absolutist thinking)
- Confidence score

### Audio Analysis
- Emotion states (calm, stressed, anxious)
- Acoustic features (pitch, energy, voice quality)
- Confidence score based on audio quality

### Video Analysis
- Facial emotions (7 classes)
- Negative/positive emotion aggregates
- Face detection metadata (faces detected, frames analyzed)
- Confidence based on face detection rate

### Fusion Output
- Overall risk score (0-1)
- Risk level (LOW, MILD, MODERATE, HIGH)
- Confidence-weighted prediction
- Reasoning for prediction
- Individual modality contributions

## 🗂️ Project Structure

```
MMHMS/
├── backend/                    # FastAPI backend
├── frontend/                   # React + Vite frontend
├── Reports/                    # Research paper and documentation
├── fusion.py                   # Intelligent multimodal fusion logic
├── requirements.txt            # ML-related Python dependencies
├── models/
│   ├── audio_model.py         # Enhanced audio emotion CNN
│   ├── text_model.py          # Text sentiment & emotion analysis
│   └── video_model.py         # Facial emotion recognition (ResNet18)
├── utils/
│   ├── stt_whisper.py         # Speech-to-text using Faster-Whisper
│   ├── preprocess_audio.py   # Audio feature extraction utilities
│   ├── preprocess_text.py    # Text linguistic analysis utilities
│   └── preprocess_video.py   # Video/face processing utilities
└── weights/
    ├── audio_model.pt         # Audio model weights (if trained)
    ├── text_model.pt          # Text model weights (if trained)
    └── video_model.pt         # Video model weights (if trained)
```

## 🔬 Technical Details

### Dependencies (by layer)

- **Backend** (see `backend/requirements.txt`): FastAPI, Uvicorn, Pydantic, httpx, etc.
- **Frontend** (see `frontend/package.json`): React, Vite, Tailwind, lucide-react, etc.
- **ML/Research** (see `requirements.txt`): PyTorch, Transformers, Librosa, OpenCV, Faster-Whisper, etc.

### Performance
- **Model Loading**: ~5-10 seconds (first time only, then cached)
- **Analysis Time**: ~10-30 seconds per video (depends on length)
- **Memory Usage**: ~1-2 GB RAM

### Accuracy Notes
- Models use pretrained backbones but require fine-tuning on mental health datasets for production use
- Current implementation is a **research prototype**
- Not suitable for clinical diagnosis without proper validation

## ⚠️ Important Disclaimers

1. **Not a Diagnostic Tool**: This system is for research and educational purposes only
2. **Professional Help**: Always consult qualified mental health professionals for diagnosis and treatment
3. **Privacy**: Videos and transcripts are processed locally and temporarily (deleted after analysis)
4. **Bias**: AI models may have biases - results should be interpreted carefully

## 🚀 Future Enhancements

### Model Improvements
- [ ] Fine-tune models on mental health datasets (e.g., DAIC-WOZ, Reddit Mental Health)
- [ ] Implement attention mechanisms for better fusion
- [ ] Add temporal analysis (track changes over multiple sessions)
- [ ] Support for multiple languages

### Features
- [ ] User history and longitudinal tracking
- [ ] Detailed PDF reports with recommendations
- [ ] Real-time webcam analysis
- [ ] Batch processing for multiple videos
- [ ] API endpoints for integration

### Clinical
- [ ] HIPAA compliance measures
- [ ] Clinician dashboard
- [ ] Risk scoring calibration with clinical data
- [ ] Integration with EHR systems

## 📚 References

### Datasets
- **DAIC-WOZ**: Depression detection from clinical interviews
- **RAVDESS**: Emotional speech audio
- **FER2013**: Facial expression recognition
- **Reddit Mental Health**: Text-based depression/anxiety detection

### Models
- DistilBERT: https://huggingface.co/distilbert-base-uncased
- Emotion Classification: https://huggingface.co/j-hartmann/emotion-english-distilroberta-base
- ResNet18: https://pytorch.org/vision/stable/models.html
- Faster-Whisper: https://github.com/guillaumekln/faster-whisper

## 🤝 Contributing

Contributions welcome! Areas of interest:
- Model training scripts
- Additional preprocessing utilities
- UI/UX improvements
- Documentation and tutorials
- Bug fixes and optimizations

## 📄 License

This project is for educational/research purposes. Ensure compliance with all applicable regulations when deploying in production.

## 🙋 Support

For issues, questions, or suggestions, please open an issue in the repository.

---

## 🧩 Troubleshooting (Windows quick fixes)

- **PowerShell won’t activate venv:**
    - Run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` then `./venv/Scripts/Activate.ps1`.
- **Backend import error (`No module named 'app'`):**
    - Use `python -m uvicorn app.main:app --app-dir backend ...` (from repo root), or run uvicorn from inside `backend/`.
- **Audio/video streaming fails:**
    - Ensure FFmpeg is available on PATH, or allow `imageio-ffmpeg` to download binaries.


Built with PyTorch/Transformers for ML, FastAPI for backend, and React/Vite/Tailwind for the web UI.
