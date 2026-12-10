import asyncio
import json
import socket
from unittest.mock import AsyncMock, patch

import pytest

from app.probes import probe
from app.targets import Endpoint, configured_targets


def configure(
    monkeypatch: pytest.MonkeyPatch, address: str, cidr: str, port: object = 443
) -> None:
    monkeypatch.setenv(
        "NETWATCH_TARGETS", json.dumps([{"address": address, "port": port}])
    )
    monkeypatch.setenv("NETWATCH_CIDRS", cidr)
    monkeypatch.setenv("NETWATCH_PORTS", "443")


@pytest.mark.parametrize(
    ("address", "cidr"),
    [
        ("localhost", "127.0.0.0/8"),
        ("127.0.0.1", "127.0.0.1/32"),
        ("169.254.169.254", "169.254.0.0/16"),
        ("10.1.2.3", "10.1.3.0/24"),
        ("0.0.0.0", "0.0.0.0/32"),
        ("224.1.2.3", "224.0.0.0/4"),
        ("10.2.3.255", "10.2.3.0/24"),
        ("10.1.2.3", "0.0.0.0/0"),
        ("::ffff:127.0.0.1", "::ffff:127.0.0.1/128"),
        ("fe80::1%eth0", "fe80::/10"),
        ("64:ff9b::a00:1", "64:ff9b::/96"),
        ("2002:7f00:1::1", "2002::/16"),
        ("168.63.129.16", "168.63.129.16/32"),
        ("100.100.100.200", "100.64.0.0/10"),
    ],
)
def test_deny_before_connect(
    monkeypatch: pytest.MonkeyPatch, address: str, cidr: str
) -> None:
    configure(monkeypatch, address, cidr)
    with pytest.raises(ValueError, match="Invalid monitoring configuration"):
        configured_targets()


@pytest.mark.parametrize("port", [80, "443", True, 65536])
def test_allowed_port_required(monkeypatch: pytest.MonkeyPatch, port: object) -> None:
    configure(monkeypatch, "10.4.2.1", "10.4.0.0/16", port)
    with pytest.raises(ValueError):
        configured_targets()


def test_explicit_target(monkeypatch: pytest.MonkeyPatch) -> None:
    configure(monkeypatch, "10.4.2.1", "10.4.0.0/16")
    assert configured_targets() == (Endpoint(address="10.4.2.1", port=443),)


def test_probe_connect_failure_and_cancellation() -> None:
    async def exercise() -> None:
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", 0))
            listener.listen()
            target = Endpoint(address="127.0.0.1", port=listener.getsockname()[1])
            result = await probe(target)
            assert (
                result.available
                and result.latency_ms is not None
                and result.latency_ms >= 0
            )
        assert (await probe(target)).available is False
        connect = AsyncMock(side_effect=asyncio.CancelledError)
        with patch.object(asyncio.get_running_loop(), "sock_connect", connect):
            with pytest.raises(asyncio.CancelledError):
                await probe(target)

    asyncio.run(exercise())


def test_stalled_connect_has_deadline() -> None:
    async def exercise() -> None:
        pending = asyncio.Event()

        async def stall(*args: object) -> None:
            await pending.wait()

        with patch.object(asyncio.get_running_loop(), "sock_connect", stall):
            async with asyncio.timeout(4):
                result = await probe(Endpoint(address="10.4.2.1", port=443))
            assert result.available is False
            assert result.latency_ms is not None and 1500 <= result.latency_ms < 4000

    asyncio.run(exercise())
