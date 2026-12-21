from uuid import UUID

from fastapi.testclient import TestClient


def test_valid_correlation_id_is_echoed(client: TestClient) -> None:
    sent = "4f0c2a1e-8c3b-4f5e-9a51-2a8f0e6b9d10"

    response = client.get("/health/live", headers={"X-Correlation-Id": sent})

    assert response.headers["X-Correlation-Id"] == sent


def test_missing_correlation_id_is_generated(client: TestClient) -> None:
    response = client.get("/health/live")

    assert UUID(response.headers["X-Correlation-Id"]).version == 4


def test_non_uuid_correlation_id_is_replaced(client: TestClient) -> None:
    response = client.get("/health/live", headers={"X-Correlation-Id": "abc\nforged-log-line"})

    returned = response.headers["X-Correlation-Id"]
    assert returned != "abc\nforged-log-line"
    assert UUID(returned).version == 4


def test_each_request_without_an_id_gets_its_own(client: TestClient) -> None:
    first = client.get("/health/live").headers["X-Correlation-Id"]
    second = client.get("/health/live").headers["X-Correlation-Id"]

    assert first != second
