"""Readiness against a real psycopg pool: no fake database check."""

import os
import socket

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.core.config import Settings
from app.main import create_app

pytestmark = pytest.mark.integration


def closed_local_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port: int = sock.getsockname()[1]
    return port


def readiness(database_url: str) -> tuple[int, object]:
    settings = Settings(
        database_url=SecretStr(database_url),
        readiness_timeout_seconds=0.5,
    )
    with TestClient(create_app(settings)) as client:
        response = client.get("/health/ready")
    return response.status_code, response.json()


def test_ready_is_503_when_postgres_is_unreachable() -> None:
    url = f"postgresql://eaip_ai:placeholder@127.0.0.1:{closed_local_port()}/eaip"

    status, body = readiness(url)

    assert status == 503
    assert body == {"status": "down", "checks": {"database": "down"}}


@pytest.mark.skipif(not os.environ.get("TEST_DATABASE_URL"), reason="TEST_DATABASE_URL is not set")
def test_ready_is_ok_when_postgres_answers() -> None:
    status, body = readiness(os.environ["TEST_DATABASE_URL"])

    assert status == 200
    assert body == {"status": "ok", "checks": {"database": "up"}}
