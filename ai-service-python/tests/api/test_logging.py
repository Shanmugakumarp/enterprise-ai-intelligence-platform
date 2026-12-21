import json
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.api.conftest import build_app

CORRELATION_ID = "4f0c2a1e-8c3b-4f5e-9a51-2a8f0e6b9d10"


def log_lines(captured: str) -> list[dict[str, Any]]:
    return [json.loads(line) for line in captured.splitlines() if line.strip()]


def test_each_request_is_logged_as_json_with_its_correlation_id(
    capsys: pytest.CaptureFixture[str],
) -> None:
    with TestClient(build_app()) as client:
        client.get("/health/live", headers={"X-Correlation-Id": CORRELATION_ID})

    lines = log_lines(capsys.readouterr().out)
    request_line = next(line for line in lines if line["message"] == "request completed")
    assert request_line["correlation_id"] == CORRELATION_ID
    assert request_line["level"] == "INFO"
    assert request_line["method"] == "GET"
    assert request_line["path"] == "/health/live"
    assert request_line["status"] == 200
    assert request_line["duration_ms"] >= 0


def test_unhandled_error_is_logged_with_traceback_under_the_response_correlation_id(
    capsys: pytest.CaptureFixture[str],
) -> None:
    app = build_app()

    @app.get("/test/boom")
    async def boom() -> None:
        raise RuntimeError("boom")

    with TestClient(app) as client:
        response = client.get("/test/boom")

    lines = log_lines(capsys.readouterr().out)
    error_line = next(line for line in lines if line["level"] == "ERROR")
    assert error_line["correlation_id"] == response.headers["X-Correlation-Id"]
    assert "RuntimeError: boom" in error_line["exception"]
    request_line = next(line for line in lines if line["message"] == "request completed")
    assert request_line["status"] == 500
