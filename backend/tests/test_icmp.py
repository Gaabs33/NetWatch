import asyncio
import json
import sys
from unittest.mock import AsyncMock

import pytest

from app import probes
from app.targets import Endpoint, configured_targets


@pytest.mark.parametrize(
    ("address", "authorized", "extra", "valid"),
    [
        ("10.2.3.4", "10.2.3.4/32", {}, True),
        ("10.2.3.4", "10.2.3.5/32", {}, False),
        ("169.254.169.254", "169.254.169.254/32", {}, False),
        ("::1", "::1/128", {}, False),
        ("localhost", "10.0.0.0/8", {}, False),
        ("10.2.3.4", "10.2.3.4/32", {"port": 80}, False),
    ],
)
def test_icmp_authorization(
    monkeypatch: pytest.MonkeyPatch,
    address: str,
    authorized: str,
    extra: dict[str, int],
    valid: bool,
) -> None:
    monkeypatch.setenv(
        "NETWATCH_TARGETS",
        json.dumps([{"protocol": "icmp", "address": address, **extra}]),
    )
    monkeypatch.setenv("NETWATCH_CIDRS", authorized)
    monkeypatch.delenv("NETWATCH_PORTS", raising=False)
    if valid:
        assert configured_targets() == (Endpoint(address=address, protocol="icmp"),)
    else:
        with pytest.raises(ValueError):
            configured_targets()


@pytest.mark.parametrize(
    ("samples", "available", "rtt", "loss", "error"),
    [
        ([5.0, None, 7.0], True, 6.0, 100 / 3, None),
        ([None, None, None], False, None, 100.0, None),
        ([PermissionError()], None, None, None, "permission_denied"),
        ([OSError()], None, None, None, "socket_error"),
    ],
)
def test_echo_outcomes(
    monkeypatch: pytest.MonkeyPatch,
    samples: list[float | None | Exception],
    available: bool | None,
    rtt: float | None,
    loss: float | None,
    error: str | None,
) -> None:
    async def run() -> None:
        monkeypatch.setattr(sys, "platform", "linux")
        monkeypatch.setattr(probes, "echo", AsyncMock(side_effect=samples))
        result = await probes.probe(Endpoint(address="10.2.3.4", protocol="icmp"))
        assert (
            result.available,
            result.latency_ms,
            result.packet_loss_pct,
            result.probe_error,
        ) == (available, rtt, loss, error)

    asyncio.run(run())
