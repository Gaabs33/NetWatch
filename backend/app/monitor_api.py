from collections.abc import AsyncIterator
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import CheckResult, Target

router = APIRouter(prefix="/api/v1/targets")


class TargetView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    address: str
    port: int | None
    protocol: str
    configured: bool


class ResultView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    checked_at: datetime
    protocol: str
    available: bool | None
    latency_ms: float | None
    packet_loss_pct: float | None
    probe_error: str | None


async def session(request: Request) -> AsyncIterator[AsyncSession]:
    try:
        async with AsyncSession(request.app.state.engine) as db:
            yield db
    except SQLAlchemyError:
        raise HTTPException(503, "Monitoring data unavailable") from None


Database = Annotated[AsyncSession, Depends(session)]
Limit = Annotated[int, Query(ge=1, le=100)]


@router.get("")
async def targets(
    request: Request,
    db: Database,
    limit: Limit = 50,
    after: Annotated[int, Query(ge=0)] = 0,
) -> list[TargetView]:
    rows = await db.scalars(
        select(Target).where(Target.id > after).order_by(Target.id).limit(limit)
    )
    return [
        TargetView(
            id=row.id,
            address=row.address,
            port=row.port,
            protocol=row.protocol,
            configured=(row.address, row.port) in request.app.state.endpoints,
        )
        for row in rows
    ]


async def target_results(
    db: AsyncSession, target_id: int, limit: int, before: int | None = None
) -> list[ResultView]:
    target = await db.get(Target, target_id)
    if target is None:
        raise HTTPException(404, "Unknown target")
    query = select(CheckResult).where(CheckResult.target_id == target_id)
    if before is not None:
        query = query.where(CheckResult.id < before)
    rows = await db.scalars(query.order_by(CheckResult.id.desc()).limit(limit))
    return [
        ResultView(
            id=row.id,
            checked_at=row.checked_at,
            protocol=target.protocol,
            available=row.available,
            latency_ms=row.latency_ms,
            packet_loss_pct=row.packet_loss_pct,
            probe_error=row.probe_error,
        )
        for row in rows
    ]


@router.get("/{target_id}/status")
async def status(target_id: int, db: Database) -> ResultView | None:
    results = await target_results(db, target_id, 1)
    return results[0] if results else None


@router.get("/{target_id}/history")
async def history(
    target_id: int,
    db: Database,
    limit: Limit = 50,
    before: Annotated[int | None, Query(gt=0)] = None,
) -> list[ResultView]:
    return await target_results(db, target_id, limit, before)
