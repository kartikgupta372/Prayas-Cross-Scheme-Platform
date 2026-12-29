from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "PRAYAS Scheme Intelligence API"
    api_v1_prefix: str = "/api/v1"
    # Defaults to SQLite for zero-friction local dev; override with PostgreSQL URL in .env / docker-compose
    database_url: str = "sqlite:///./prayas_dev.db"
    jwt_secret: str = "dev-only-change-before-production-prayas-secret-32b"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480
    demo_role_switcher: bool = True
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]


settings = Settings()

