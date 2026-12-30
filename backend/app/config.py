"""Application configuration using Pydantic Settings.

Why:
    Centralizes runtime configuration so defaults (like saturation threshold and
    database URL) are explicit, documented, and easy to override via environment
    variables without hardcoding assumptions inside analytical code.
"""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "PRAYAS Scheme Intelligence API"
    app_version: str = "1.0.0-phase1"
    api_prefix: str = "/api/v1"

    # Database: PostgreSQL in production/docker, SQLite fallback for local dev.
    database_url: str = "sqlite:///./prayas_dev.db"

    # Security & Auth
    jwt_secret: str = "dev-only-change-in-production-secret-key-min-32-chars"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480
    allow_demo_role_switch: bool = True

    # Configurable analytical defaults (PRD Objectives 1a, 1b, 1c & Spec 6A)
    default_saturation_threshold_pct: float = 95.0
    near_saturation_margin_pct: float = 10.0  # e.g., >= 85% when threshold is 95%
    min_benchmark_weight_coverage: float = 0.50

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
