from __future__ import annotations

from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    _BACKEND_ENV = Path(__file__).resolve().parents[2] / ".env"  # backend/.env
    _ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"  # repo_root/.env (optional)

    model_config = SettingsConfigDict(
        env_file=(str(_BACKEND_ENV), str(_ROOT_ENV)),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    cors_allow_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )
    # Dev-friendly: if Vite picks a different port (5174, 5175, ...), still allow it.
    # In production, set this to null and use explicit allow list.
    cors_allow_origin_regex: str | None = Field(default=r"^http://(localhost|127\.0\.0\.1):\d+$")

    # LLM backend (default: local Ollama, no API keys needed)
    llm_provider: str = Field(default="ollama")
    ollama_base_url: str = Field(default="http://127.0.0.1:11434")
    ollama_model: str = Field(default="qwen2.5:1.5b-instruct")


settings = Settings()
