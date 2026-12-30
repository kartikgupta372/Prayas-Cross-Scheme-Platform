"""Application configuration using Pydantic Settings.

Why:
    Centralizes runtime configuration so defaults (like saturation threshold and
    database URL) are explicit, documented, and easy to override via environment
    variables without hardcoding assumptions inside analytical code.
"""

from functools import lru_cache
from secrets import token_urlsafe

from pathlib import Path
from typing import Literal

from pydantic import Field, PrivateAttr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "PRAYAS Scheme Intelligence API"
    app_version: str = "1.0.0-phase1"
    api_prefix: str = "/api/v1"

    # Database: PostgreSQL in production/docker, SQLite fallback for local dev.
    database_url: str = "sqlite:///./prayas_dev.db"

    # Security & Auth
    jwt_secret: str = Field(default_factory=lambda: token_urlsafe(48), min_length=32, repr=False)
    jwt_algorithm: Literal["HS256"] = "HS256"
    jwt_expire_minutes: int = Field(default=60, ge=1, le=480)
    allow_demo_role_switch: bool = False

    # A single pinned issuer and explicit subject-to-local-account mappings.
    identity_issuer: str | None = None
    identity_audience: str | None = None
    identity_public_key_file: Path | None = None
    identity_subjects: dict[str, str] = Field(default_factory=dict, repr=False)
    _identity_key: object | None = PrivateAttr(default=None)

    @property
    def demo_enabled(self) -> bool:
        return self.allow_demo_role_switch and self.identity_key is None

    @property
    def identity_key(self) -> object | None:
        return self._identity_key

    @model_validator(mode="after")
    def load_identity_key(self):
        if not any((self.identity_issuer, self.identity_audience, self.identity_public_key_file, self.identity_subjects)):
            return self
        if self.allow_demo_role_switch:
            raise ValueError("Disable demo access before configuring institutional identity.")
        if not all((self.identity_issuer, self.identity_audience, self.identity_public_key_file, self.identity_subjects)):
            raise ValueError("Identity requires issuer, audience, public key file and subject mapping.")
        if any(not sub.strip() or not uid.strip() for sub, uid in self.identity_subjects.items()):
            raise ValueError("Identity mappings require nonempty subjects and account IDs.")
        try:
            from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicKey
            from cryptography.hazmat.primitives.serialization import load_pem_public_key
        except ImportError as exc:
            raise ValueError("Install requirements-identity.txt for institutional access.") from exc
        key = load_pem_public_key(self.identity_public_key_file.read_bytes())
        if not isinstance(key, RSAPublicKey) or key.key_size < 2048:
            raise ValueError("Identity requires an RSA public key of at least 2048 bits.")
        self._identity_key = key
        return self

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
