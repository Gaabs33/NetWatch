import asyncio
import logging
from dataclasses import asdict

from sqlalchemy import insert, select, tuple_
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncEngine

from app.models import CheckResult, Target
from app.probes import probe
from app.targets import Endpoint


async def monitor(engine: AsyncEngine, targets: tuple[Endpoint, ...]) -> None:
    ids: dict[Endpoint, int] = {}
    while True:
        try:
            if not ids:
                async with engine.begin() as conn:
                    await conn.execute(
                        pg_insert(Target).on_conflict_do_nothing(),
                        [{"address": t.address, "port": t.port} for t in targets],
                    )
                    rows = await conn.execute(
                        select(Target.address, Target.port, Target.id).where(
                            tuple_(Target.address, Target.port).in_(
                                [
                                    (t.address, t.port)
                                    for t in targets
                                    if t.port is not None
                                ]
                            )
                            | (
                                Target.port.is_(None)
                                & Target.address.in_(
                                    [t.address for t in targets if t.protocol == "icmp"]
                                )
                            )
                        )
                    )
                    registered = {
                        Endpoint(
                            address=a, port=p, protocol="icmp" if p is None else "tcp"
                        ): i
                        for a, p, i in rows
                    }
                ids = registered
            for offset in range(0, len(targets), 4):
                batch = targets[offset : offset + 4]
                async with asyncio.TaskGroup() as group:
                    tasks = [group.create_task(probe(target)) for target in batch]
                observations = []
                for target, task in zip(batch, tasks, strict=True):
                    observations.append(
                        {"target_id": ids[target], **asdict(task.result())}
                    )
                async with engine.begin() as conn:
                    await conn.execute(insert(CheckResult), observations)
        except (SQLAlchemyError, OSError):
            ids.clear()
            logging.getLogger(__name__).warning("Monitoring database unavailable")
        await asyncio.sleep(60)
