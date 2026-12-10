import asyncio
import errno
import secrets
import socket
import struct
import sys
from dataclasses import dataclass, field
from datetime import UTC, datetime
from time import monotonic

from app.targets import Endpoint


@dataclass(frozen=True)
class Observation:
    available: bool | None
    latency_ms: float | None = None
    packet_loss_pct: float | None = None
    probe_error: str | None = None
    checked_at: datetime = field(default_factory=lambda: datetime.now(UTC))


async def echo(address: str, sequence: int) -> float | None:
    """Use a Linux ping datagram socket; the kernel supplies identifier and checksum."""
    ipv6 = ":" in address
    family = socket.AF_INET6 if ipv6 else socket.AF_INET
    protocol = socket.IPPROTO_ICMPV6 if ipv6 else socket.IPPROTO_ICMP
    request_type, reply_type = (128, 129) if ipv6 else (8, 0)
    nonce = secrets.token_bytes(16)
    packet = struct.pack("!BBHHH", request_type, 0, 0, 0, sequence) + nonce
    loop = asyncio.get_running_loop()
    try:
        with socket.socket(family, socket.SOCK_DGRAM, protocol) as sock:
            sock.setblocking(False)
            deadline = loop.time() + 1
            async with asyncio.timeout_at(deadline):
                # Datagram connect only selects the peer. Use the validated literal
                # directly; asyncio's address resolver assumes UDP for SOCK_DGRAM.
                sock.connect((address, 0))
                start = monotonic()
                await loop.sock_sendall(sock, packet)
                while loop.time() < deadline:
                    reply = await loop.sock_recv(sock, 128)
                    if reply[:2] == bytes((reply_type, 0)) and reply[6:] == packet[6:]:
                        return (monotonic() - start) * 1000
    except TimeoutError:
        return None
    except OSError as exc:
        if exc.errno not in (errno.EHOSTUNREACH, errno.ENETUNREACH, errno.ECONNREFUSED):
            raise
    return None


async def probe(target: Endpoint) -> Observation:
    if target.protocol == "icmp":
        if sys.platform != "linux":
            return Observation(None, probe_error="unsupported")
        try:
            replies = []
            for sequence in range(3):
                elapsed = await echo(target.address, sequence)
                if elapsed is not None:
                    replies.append(elapsed)
        except PermissionError:
            return Observation(None, probe_error="permission_denied")
        except OSError:
            return Observation(None, probe_error="socket_error")
        return Observation(
            bool(replies),
            sum(replies) / len(replies) if replies else None,
            100 * (3 - len(replies)) / 3,
        )

    if target.port is None:
        raise ValueError("TCP requires a port")
    start = monotonic()
    family = socket.AF_INET6 if ":" in target.address else socket.AF_INET
    try:
        with socket.socket(family, socket.SOCK_STREAM) as sock:
            sock.setblocking(False)
            async with asyncio.timeout(2):
                await asyncio.get_running_loop().sock_connect(
                    sock, (target.address, target.port)
                )
        available = True
    except PermissionError:
        return Observation(None, probe_error="permission_denied")
    except (TimeoutError, OSError):
        available = False
    return Observation(available, (monotonic() - start) * 1000)
