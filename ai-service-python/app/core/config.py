"""Service configuration, read from `AI_`-prefixed environment variables at startup."""

from typing import Literal, Self

from psycopg import ProgrammingError
from psycopg.conninfo import conninfo_to_dict
from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Validated settings. A missing or invalid value stops the service at startup."""

    # hide_input_in_errors: a rejected value (the database URL holds a password) never reaches
    # the startup error message.
    model_config = SettingsConfigDict(env_prefix="AI_", frozen=True, hide_input_in_errors=True)

    database_url: SecretStr
    """libpq connection string for the `eaip_ai` login user."""

    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    db_pool_min_size: int = Field(default=1, ge=0, le=50)
    db_pool_max_size: int = Field(default=10, ge=1, le=100)
    readiness_timeout_seconds: float = Field(default=2.0, gt=0, le=30)
    """Upper bound for one readiness probe's database check."""

    @field_validator("database_url")
    @classmethod
    def _parseable_conninfo(cls, value: SecretStr) -> SecretStr:
        try:
            conninfo_to_dict(value.get_secret_value())
        except ProgrammingError:
            # The driver's message quotes part of the string; do not chain it.
            raise ValueError("not a valid libpq connection string or URI") from None
        return value

    @model_validator(mode="after")
    def _pool_bounds(self) -> Self:
        if self.db_pool_min_size > self.db_pool_max_size:
            raise ValueError("db_pool_min_size must not exceed db_pool_max_size")
        return self
