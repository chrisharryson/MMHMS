from __future__ import annotations

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    cors_allow_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )
    # Dev-friendly: if Vite picks a different port (5174, 5175, ...), still allow it.
    # In production, set this to null and use explicit allow list.
    cors_allow_origin_regex: str | None = Field(default=r"^http://(localhost|127\.0\.0\.1):\d+$")
    gemini_api_key: str | None = Field(default=None)
    gemini_model: str = Field(default="gemini-1.5-flash")


settings = Settings()
