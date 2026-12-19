from collections.abc import Awaitable, Callable, Iterator, Mapping

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.core.config import Settings
from app.main import create_app

ReadinessCheck = Callable[[], Awaitable[bool]]


def make_settings() -> Settings:
    return Settings(database_url=SecretStr("postgresql://unused@127.0.0.1:1/unused"))


async def database_up() -> bool:
    return True


async def database_down() -> bool:
    return False


def build_app(checks: Mapping[str, ReadinessCheck] | None = None) -> FastAPI:
    return create_app(make_settings(), readiness_checks=checks or {"database": database_up})


@pytest.fixture
def app() -> FastAPI:
    return build_app()


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client
