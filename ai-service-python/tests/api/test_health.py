from fastapi.testclient import TestClient

from tests.api.conftest import build_app, database_down


def test_liveness_reports_ok(client: TestClient) -> None:
    response = client.get("/health/live")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_readiness_is_ok_when_every_dependency_is_up(client: TestClient) -> None:
    response = client.get("/health/ready")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "checks": {"database": "up"}}


def test_readiness_is_503_with_probe_body_when_database_is_down() -> None:
    with TestClient(build_app({"database": database_down})) as client:
        response = client.get("/health/ready")

    assert response.status_code == 503
    assert response.headers["content-type"] == "application/json"
    assert response.json() == {"status": "down", "checks": {"database": "down"}}
