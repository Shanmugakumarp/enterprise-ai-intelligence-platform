from typing import Any
from uuid import UUID

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

PROBLEM_TYPE = (
    "https://github.com/Shanmugakumarp/enterprise-ai-intelligence-platform"
    "/blob/main/docs/api/README.md#errors"
)


class Search(BaseModel):
    query: str = Field(min_length=1, max_length=20)
    top_k: int = Field(default=8, ge=1, le=50)


@pytest.fixture
def app(app: FastAPI) -> FastAPI:
    @app.post("/test/search")
    async def search(body: Search) -> dict[str, str]:
        return {"query": body.query}

    @app.get("/test/boom")
    async def boom() -> None:
        raise RuntimeError("password=hunter2 leaked in an exception message")

    @app.get("/test/conflict")
    async def conflict() -> None:
        raise HTTPException(status_code=409)

    return app


def assert_problem(response, status: int, code: str) -> dict[str, Any]:
    assert response.status_code == status
    assert response.headers["content-type"] == "application/problem+json"
    body: dict[str, Any] = response.json()
    assert body["type"] == PROBLEM_TYPE
    assert body["status"] == status
    assert body["code"] == code
    assert body["title"]
    assert body["correlation_id"] == response.headers["X-Correlation-Id"]
    UUID(body["correlation_id"])
    return body


def test_unknown_route_is_not_found_problem(client: TestClient) -> None:
    sent = "4f0c2a1e-8c3b-4f5e-9a51-2a8f0e6b9d10"

    response = client.get("/internal/v1/nope", headers={"X-Correlation-Id": sent})

    body = assert_problem(response, 404, "not_found")
    assert body["correlation_id"] == sent


def test_wrong_method_is_method_not_allowed_problem(client: TestClient) -> None:
    response = client.post("/health/live")

    assert_problem(response, 405, "method_not_allowed")
    assert response.headers["allow"] == "GET"


def test_invalid_body_is_400_validation_failed_with_field_errors(client: TestClient) -> None:
    response = client.post("/test/search", json={"query": "x" * 21, "top_k": 0})

    body = assert_problem(response, 400, "validation_failed")
    assert {error["field"] for error in body["errors"]} == {"body.query", "body.top_k"}
    assert all(error["message"] for error in body["errors"])
    assert "x" * 21 not in response.text


def test_malformed_json_is_400_validation_failed(client: TestClient) -> None:
    response = client.post(
        "/test/search", content=b"{not json", headers={"content-type": "application/json"}
    )

    assert_problem(response, 400, "validation_failed")


def test_unhandled_error_is_500_internal_error_without_details(client: TestClient) -> None:
    response = client.get("/test/boom")

    body = assert_problem(response, 500, "internal_error")
    assert "detail" not in body
    assert "hunter2" not in response.text
    assert "RuntimeError" not in response.text


def test_status_without_a_catalogue_code_never_emits_an_uncatalogued_code(
    client: TestClient,
) -> None:
    response = client.get("/test/conflict")

    assert_problem(response, 500, "internal_error")
