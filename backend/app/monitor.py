import asyncio
import logging
import socket
from datetime import UTC, datetime
from time import monotonic

from sqlalchemy import insert, select, tuple_
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncEngine

from app.models import CheckResult, Target
from app.targets import Endpoint


async def probe(target: Endpoint) -> tuple[datetime, bool, float]:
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
    except (TimeoutError, OSError):
        available = False
    return datetime.now(UTC), available, (monotonic() - start) * 1000


async def monitor(engine: AsyncEngine, targets: tuple[Endpoint, ...]) -> None:
    ids: dict[Endpoint, int] = {}
    while True:
        try:
            if not ids:
                async with engine.begin() as conn:
                    await conn.execute(
                        pg_insert(Target).on_conflict_do_nothing(),
                        [t.model_dump() for t in targets],
                    )
                    rows = await conn.execute(
                        select(Target.address, Target.port, Target.id).where(
                            tuple_(Target.address, Target.port).in_(
                                [(t.address, t.port) for t in targets]
                            )
                        )
                    )
                    registered = {Endpoint(address=a, port=p): i for a, p, i in rows}
                ids = registered
            for offset in range(0, len(targets), 4):
                batch = targets[offset : offset + 4]
                async with asyncio.TaskGroup() as group:
                    tasks = [group.create_task(probe(target)) for target in batch]
                observations = []
                for target, task in zip(batch, tasks, strict=True):
                    stamp, available, elapsed = task.result()
                    observations.append(
                        dict(
                            target_id=ids[target],
                            checked_at=stamp,
                            available=available,
                            latency_ms=elapsed,
                        )
                    )
                async with engine.begin() as conn:
                    await conn.execute(insert(CheckResult), observations)
        except (SQLAlchemyError, OSError):
            ids.clear()
            logging.getLogger(__name__).warning("Monitoring database unavailable")
        await asyncio.sleep(60)
