import json
import os
from ipaddress import IPv4Address, ip_address, ip_network
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Endpoint(BaseModel):
    model_config = ConfigDict(strict=True, frozen=True, extra="forbid")
    address: str
    protocol: Literal["tcp", "icmp"] = "tcp"
    port: int | None = Field(default=None, ge=1, le=65535)


_PRIVATE = tuple(
    ip_network(cidr) for cidr in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")
)
# Limit IPv6 to native global unicast; exclude transition and special-use space.
_V6 = ip_network("2000::/3")
_V6_DENY = tuple(
    ip_network(cidr)
    for cidr in ("2001::/23", "2002::/16", "3fff::/20", "2001:db8::/32")
)


def configured_targets() -> tuple[Endpoint, ...]:
    try:
        networks = [
            ip_network(s.strip())
            for s in os.getenv("NETWATCH_CIDRS", "").split(",")
            if s.strip()
        ]
        ports = {
            int(s.strip())
            for s in os.getenv("NETWATCH_PORTS", "").split(",")
            if s.strip()
        }
        values = json.loads(os.getenv("NETWATCH_TARGETS", "[]"))
        if (
            not isinstance(values, list)
            or len(values) > 64
            or any(n.prefixlen == 0 for n in networks)
            or any(not 1 <= port <= 65535 for port in ports)
        ):
            raise ValueError
        targets: list[Endpoint] = []
        for value in values:
            target = Endpoint.model_validate(value)
            ip = ip_address(target.address)
            if isinstance(ip, IPv4Address):
                safe = (ip.is_global or any(ip in n for n in _PRIVATE)) and not (
                    ip.is_multicast
                    or ip.is_reserved
                    or ip == IPv4Address("168.63.129.16")
                    or ip in ip_network("192.0.0.0/24")
                    or ip in ip_network("192.88.99.0/24")
                )
            else:
                safe = (
                    ip.scope_id is None
                    and ip in _V6
                    and ip.is_global
                    and not any(ip in n for n in _V6_DENY)
                )
            authorized = any(ip in n for n in networks)
            boundary = isinstance(ip, IPv4Address) and any(
                ip in n
                and n.prefixlen < 31
                and ip in (n.network_address, n.broadcast_address)
                for n in networks
            )
            if (
                not safe
                or not authorized
                or boundary
                or (target.protocol == "tcp" and target.port not in ports)
                or (target.protocol == "icmp" and target.port is not None)
            ):
                raise ValueError
            endpoint = target.model_copy(update={"address": str(ip)})
            if endpoint in targets:
                raise ValueError
            targets.append(endpoint)
        return tuple(targets)
    except ValueError:
        raise ValueError("Invalid monitoring configuration") from None
