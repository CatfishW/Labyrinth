from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import List

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


logger = logging.getLogger(__name__)


class AIEndpoint:
    __slots__ = ("base_url", "api_key", "model", "label")

    def __init__(self, base_url: str, api_key: str = "", model: str = "", label: str = "") -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key or ""
        self.model = model or ""
        self.label = label or self.model or self.base_url

    def __repr__(self) -> str:  # pragma: no cover - debug helper
        return f"AIEndpoint({self.label!r})"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="LABYRINTH_",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    host: str = "127.0.0.1"
    port: int = 16891
    root_path: str = "/Labyrinth/api"

    db_url: str = "sqlite+aiosqlite:///./data/labyrinth.db"
    media_dir: str = "./media"
    public_media_base: str = "/Labyrinth/media"
    max_upload_mb: int = 15

    jwt_secret: str = "change-me"
    jwt_hours: int = 168

    cors_origins: str = "https://yanlai.agaii.org"

    # Legacy single-endpoint (kept for back-compat). Prefer `ai_endpoints_json`.
    ai_base_url: str = ""
    ai_api_key: str = ""
    ai_model: str = ""

    # Ordered fallback chain of endpoints, JSON-encoded list of objects, e.g.:
    # [{"base_url":"https://llm.agaii.org/v1","api_key":"","model":"/home/.../Qwen3.6-27B-FP8"},
    #  {"base_url":"https://openrouter.ai/api/v1","api_key":"sk-...","model":"google/gemma-3-27b-it:free"}]
    ai_endpoints_json: str = ""
    ai_request_timeout: float = 90.0
    ai_max_tokens: int = 4096
    ai_thinking_budget: int = 512
    ai_router_retry_limit: int = 1
    xai_base_url: str = Field(
        default="https://api.agaii.org/grok/v1",
        validation_alias=AliasChoices("LABYRINTH_XAI_BASE_URL", "XAI_BASE_URL"),
    )
    xai_api_key: str = Field(
        default="",
        validation_alias=AliasChoices("LABYRINTH_XAI_API_KEY", "XAI_API_KEY", "GROK_API_KEY"),
    )
    xai_fast_model: str = Field(
        default="grok-4.1-fast",
        validation_alias=AliasChoices("LABYRINTH_XAI_FAST_MODEL", "XAI_FAST_MODEL", "GROK_FAST_MODEL"),
    )

    image_search_timeout: float = 12.0
    pexels_api_key: str = ""
    unsplash_access_key: str = ""
    pixabay_api_key: str = ""

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def ai_endpoints(self) -> List[AIEndpoint]:
        endpoints: List[AIEndpoint] = []
        if self.ai_endpoints_json.strip():
            try:
                raw = json.loads(self.ai_endpoints_json)
                if isinstance(raw, list):
                    for i, item in enumerate(raw):
                        if not isinstance(item, dict):
                            continue
                        base = str(item.get("base_url", "")).strip()
                        model = str(item.get("model", "")).strip()
                        if not base or not model:
                            continue
                        endpoints.append(
                            AIEndpoint(
                                base_url=base,
                                api_key=str(item.get("api_key", "")).strip(),
                                model=model,
                                label=str(item.get("label", "")).strip() or f"ep{i}:{model}",
                            )
                        )
            except (ValueError, TypeError) as exc:
                logger.warning("Bad LABYRINTH_AI_ENDPOINTS_JSON: %s", exc)

        if not endpoints and self.ai_base_url and self.ai_model:
            endpoints.append(
                AIEndpoint(
                    base_url=self.ai_base_url,
                    api_key=self.ai_api_key,
                    model=self.ai_model,
                    label=f"legacy:{self.ai_model}",
                )
            )

        if self.xai_api_key and self.xai_base_url and self.xai_fast_model:
            endpoints.append(
                AIEndpoint(
                    base_url=self.xai_base_url,
                    api_key=self.xai_api_key,
                    model=self.xai_fast_model,
                    label=f"grok:{self.xai_fast_model}",
                )
            )

        unique: List[AIEndpoint] = []
        seen: set[tuple[str, str]] = set()
        for ep in endpoints:
            key = (ep.base_url, ep.model)
            if key in seen:
                continue
            seen.add(key)
            unique.append(ep)
        return unique

    @property
    def media_path(self) -> Path:
        p = Path(self.media_dir).resolve()
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def data_dir(self) -> Path:
        # SQLite path is derived from the URL; ensure parent exists if using sqlite file.
        if self.db_url.startswith("sqlite+aiosqlite:///"):
            rel = self.db_url.replace("sqlite+aiosqlite:///", "", 1)
            p = Path(rel).resolve().parent
            p.mkdir(parents=True, exist_ok=True)
            return p
        return Path(".").resolve()


settings = Settings()
# Ensure data + media dirs exist at import time.
_ = settings.data_dir
_ = settings.media_path
