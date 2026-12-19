"""Service configuration, read from `AI_`-prefixed environment variables at startup."""

from typing import Literal, Self

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Validated settings. A missing or invalid value stops the service at startup."""

    model_config = SettingsConfigDict(env_prefix="AI_", frozen=True)

    database_url: SecretStr
    """libpq connection string for the `eaip_ai` login user."""

    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    db_pool_min_size: int = Field(default=1, ge=0, le=50)
    db_pool_max_size: int = Field(default=10, ge=1, le=100)
    readiness_timeout_seconds: float = Field(default=2.0, gt=0, le=30)
    """Upper bound for one readiness probe's database check."""

    @model_validator(mode="after")
    def _pool_bounds(self) -> Self:
        if self.db_pool_min_size > self.db_pool_max_size:
            raise ValueError("db_pool_min_size must not exceed db_pool_max_size")
        return self
