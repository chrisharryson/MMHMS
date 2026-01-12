from __future__ import annotations

from dataclasses import dataclass
from threading import Lock
from typing import Any

from app.core.paths import ensure_repo_on_path


ensure_repo_on_path()

from models.text_model import load_text_model, run_text_analysis  # noqa: E402
from models.audio_model import load_audio_model, run_audio_analysis  # noqa: E402
from models.video_model import load_video_model, run_video_analysis  # noqa: E402
from fusion import late_fusion  # noqa: E402


@dataclass
class LoadedModels:
    text: Any
    audio: Any
    video: Any


_models: LoadedModels | None = None
_models_lock = Lock()


def get_models() -> LoadedModels:
    global _models
    if _models is not None:
        return _models
    with _models_lock:
        if _models is None:
            text_m = load_text_model()
            audio_m = load_audio_model()
            video_m = load_video_model()
            _models = LoadedModels(text=text_m, audio=audio_m, video=video_m)
    return _models


def infer_text(text: str) -> dict[str, Any]:
    models = get_models()
    return run_text_analysis(models.text, text)


def infer_audio(audio_path: str) -> dict[str, Any]:
    models = get_models()
    return run_audio_analysis(models.audio, audio_path)


def infer_video(video_path: str) -> dict[str, Any]:
    models = get_models()
    return run_video_analysis(models.video, video_path)


def infer_fusion(text_out: dict[str, Any], audio_out: dict[str, Any], video_out: dict[str, Any]) -> dict[str, Any]:
    return late_fusion(text_out, audio_out, video_out)
