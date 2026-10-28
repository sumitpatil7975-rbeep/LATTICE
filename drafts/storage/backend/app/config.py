from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = "postgresql+asyncpg://lattice:lattice-local@localhost:5432/lattice"
    jwt_secret: SecretStr = SecretStr("replace-with-a-long-random-secret-before-running")
    jwt_expire_minutes: int = 720
    frontend_origins: str = "http://localhost:5173"
    upload_dir: Path = Path("./uploads")
    max_upload_bytes: int = 4 * 1024 * 1024
    blob_storage_enabled: bool = False
    bootstrap_admin_email: str | None = None
    bootstrap_admin_password: SecretStr | None = None

    @field_validator("jwt_expire_minutes")
    @classmethod
    def validate_token_lifetime(cls, value: int) -> int:
        if not 5 <= value <= 60 * 24 * 30:
            raise ValueError("JWT_EXPIRE_MINUTES must be between 5 minutes and 30 days")
        return value

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
