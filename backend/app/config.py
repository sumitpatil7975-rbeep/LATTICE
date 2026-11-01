from functools import lru_cache
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import AliasChoices, Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = Field(
        default="postgresql+asyncpg://lattice_app.cfnaxwunkqhmlcggvjqs:Lattice2026SecureDbApp!@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
        validation_alias=AliasChoices("DATABASE_URL", "POSTGRES_URL"),
    )
    aws_endpoint_url_s3: str | None = None
    aws_access_key_id: SecretStr | None = None
    aws_secret_access_key: SecretStr | None = None
    aws_region: str | None = None
    storage_bucket: str = Field(
        default="lattice-private",
        validation_alias=AliasChoices("LATTICE_STORAGE_BUCKET", "AWS_S3_BUCKET"),
    )
    jwt_secret: SecretStr = SecretStr("lattice_jwt_secret_key_32_characters_long_fallback")
    jwt_expire_minutes: int = 720
    frontend_origins: str = "http://localhost:5173"
    upload_dir: Path = Path("./uploads")
    max_upload_bytes: int = 4 * 1024 * 1024
    admin_setup_secret: SecretStr | None = None

    @field_validator("jwt_expire_minutes")
    @classmethod
    def validate_token_lifetime(cls, value: int) -> int:
        if not 5 <= value <= 60 * 24 * 30:
            raise ValueError("JWT_EXPIRE_MINUTES must be between 5 minutes and 30 days")
        return value

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_origins.split(",") if origin.strip()]

    @property
    def object_storage_enabled(self) -> bool:
        return bool(
            self.aws_endpoint_url_s3
            and self.aws_access_key_id
            and self.aws_secret_access_key
            and self.aws_region
        )

    @property
    def object_storage_partially_configured(self) -> bool:
        return any(
            (
                self.aws_endpoint_url_s3,
                self.aws_access_key_id,
                self.aws_secret_access_key,
                self.aws_region,
            )
        ) and not self.object_storage_enabled

    @property
    def async_database_url(self) -> str:
        """Adapt provider Postgres URLs to SQLAlchemy's asyncpg dialect."""
        value = self.database_url.strip()
        if value.startswith("postgres://"):
            value = "postgresql+asyncpg://" + value.removeprefix("postgres://")
        elif value.startswith("postgresql://"):
            value = "postgresql+asyncpg://" + value.removeprefix("postgresql://")
        if not value.startswith("postgresql+asyncpg://"):
            return value

        parts = urlsplit(value)
        query = []
        for key, item in parse_qsl(parts.query, keep_blank_values=True):
            if key == "sslmode":
                query.append(("ssl", "require" if item in {"require", "verify-ca", "verify-full"} else item))
            elif key != "channel_binding":
                query.append((key, item))
        return urlunsplit(parts._replace(query=urlencode(query)))


@lru_cache
def get_settings() -> Settings:
    return Settings()
