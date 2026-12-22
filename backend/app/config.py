"""Settings read from environment variables or backend/.env."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    forge_app_id: str
    database_url: str = ""
    groq_api_key: str = ""
    forge_jwks_url: str = "https://forge.cdn.prod.atlassian-dev.net/.well-known/jwks.json"


@lru_cache
def get_settings() -> Settings:
    return Settings()
