import secrets
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app import main


@pytest.mark.parametrize(
    ("failure", "code", "status"),
    [
        (None, 200, "ready"),
        (TimeoutError(), 503, "unavailable"),
        (OperationalError("private details", {}, Exception()), 503, "unavailable"),
    ],
)
def test_health(
    monkeypatch: pytest.MonkeyPatch, failure: Exception | None, code: int, status: str
) -> None:
    monkeypatch.setenv("POSTGRES_PASSWORD", secrets.token_hex())
    probe = AsyncMock(side_effect=failure)
    monkeypatch.setattr(main, "check_database", probe)
    with TestClient(main.app, base_url="http://localhost") as client:
        assert client.get("/api/v1/health/live").json() == {"status": "alive"}
        probe.assert_not_awaited()
        response = client.get("/api/v1/health/ready")
        assert response.status_code == code
        assert response.json() == {"status": status}
        probe.assert_awaited_once()


def test_untrusted_host_and_cache(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("POSTGRES_PASSWORD", secrets.token_hex())
    monkeypatch.setenv("NETWATCH_TARGETS", "[]")
    with TestClient(main.app, base_url="http://localhost") as client:
        response = client.get("/api/v1/health/live")
        assert response.headers["cache-control"] == "no-store"
        assert (
            client.get("/api/v1/health/live", headers={"Host": "evil.example"}).status_code
            == 400
        )
        assert client.get("/api/v1/targets?after=2147483648").status_code == 422
        assert client.get("/api/v1/targets/0/status").status_code == 422
        assert (
            client.get("/api/v1/targets/1/history?before=9223372036854775808").status_code
            == 422
        )
