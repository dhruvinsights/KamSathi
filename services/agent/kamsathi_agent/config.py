import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    live_model: str = os.getenv("KAMSATHI_LIVE_MODEL", "gemini-3.8-live")
    text_model: str = os.getenv("KAMSATHI_TEXT_MODEL", "gemini-3.8-flash")
    voice: str = os.getenv("KAMSATHI_VOICE", "Achird")  # friendly, warm male voice for Sathi
    # Used only when every key is overloaded on the main model (empty disables the fallback).
    text_fallback_model: str = os.getenv("KAMSATHI_TEXT_FALLBACK_MODEL", "gemini-flash-lite-latest")
    live_fallback_model: str = os.getenv("KAMSATHI_LIVE_FALLBACK_MODEL", "")
    ops_api_url: str = os.getenv("OPS_API_URL", "http://127.0.0.1:8090").rstrip("/")
    ops_service_key: str = os.getenv("OPS_SERVICE_KEY", "dev-service-key")
    app_name: str = "kamsathi"
    # Browser origins allowed to call the agent's HTTP endpoints; empty means any (development).
    cors_origins: tuple[str, ...] = tuple(o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip())
    production: bool = bool(os.getenv("K_SERVICE")) or os.getenv("ENVIRONMENT") == "production"


def production_problems(s: "Settings") -> list[str]:
    """Settings that must be right before the agent serves real traffic."""
    if not s.production:
        return []
    problems = []
    if s.ops_service_key in ("dev-service-key", "test-key", "") or len(s.ops_service_key) < 24:
        problems.append("OPS_SERVICE_KEY must be the same random secret as the Ops API (Secret Manager)")
    if s.ops_api_url.startswith("http://127.0.0.1") or s.ops_api_url.startswith("http://localhost"):
        problems.append("OPS_API_URL must point at the deployed Ops API (https://...run.app)")
    vertex = os.getenv("GOOGLE_GENAI_USE_VERTEXAI", "").upper() in ("1", "TRUE")
    if not vertex and not os.getenv("GOOGLE_API_KEY"):
        problems.append("Set GOOGLE_API_KEY (Secret Manager) or GOOGLE_GENAI_USE_VERTEXAI=TRUE")
    return problems


settings = Settings()
