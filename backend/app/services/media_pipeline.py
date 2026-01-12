from __future__ import annotations

import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import imageio_ffmpeg

from app.services.ml_runtime import infer_audio, infer_video


@dataclass
class MediaIngestResult:
    saved_path: str
    converted_path: str
    analysis: dict[str, Any]


def _run_ffmpeg(args: list[str]) -> None:
    subprocess.run(args, capture_output=True, check=True)


def _ffmpeg_exe() -> str:
    return imageio_ffmpeg.get_ffmpeg_exe()


def convert_to_wav_16k_mono(src_path: str) -> str:
    src = Path(src_path)
    if src.suffix.lower() == ".wav":
        return str(src)

    dst = src.with_suffix(".wav")
    ffmpeg = _ffmpeg_exe()
    _run_ffmpeg(
        [
            ffmpeg,
            "-y",
            "-i",
            str(src),
            "-vn",
            "-acodec",
            "pcm_s16le",
            "-ar",
            "16000",
            "-ac",
            "1",
            str(dst),
        ]
    )
    return str(dst)


def convert_to_mp4(src_path: str) -> str:
    src = Path(src_path)
    if src.suffix.lower() == ".mp4":
        return str(src)

    dst = src.with_suffix(".mp4")
    ffmpeg = _ffmpeg_exe()
    _run_ffmpeg(
        [
            ffmpeg,
            "-y",
            "-i",
            str(src),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(dst),
        ]
    )
    return str(dst)


def ingest_audio_file(path: str) -> MediaIngestResult:
    wav = convert_to_wav_16k_mono(path)
    out = infer_audio(wav)
    return MediaIngestResult(saved_path=path, converted_path=wav, analysis=out)


def ingest_video_file(path: str) -> MediaIngestResult:
    mp4 = convert_to_mp4(path)
    out = infer_video(mp4)
    return MediaIngestResult(saved_path=path, converted_path=mp4, analysis=out)
