import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    live_model: str = os.getenv("KAMSATHI_LIVE_MODEL", "gemini-3.8-live")
    text_model: str = os.getenv("KAMSATHI_TEXT_MODEL", "gemini-3.8-flash")
    voice: str = os.getenv("KAMSATHI_VOICE", "Puck")
    ops_api_url: str = os.getenv("OPS_API_URL", "http://127.0.0.1:8081").rstrip("/")
    ops_service_key: str = os.getenv("OPS_SERVICE_KEY", "dev-service-key")
    app_name: str = "kamsathi"


settings = Settings()
