from collections.abc import AsyncIterator
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import CheckResult, Target

router = APIRouter(prefix="/api/v1/targets")


class ResultView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    checked_at: datetime
    available: bool
    latency_ms: float


class TargetView(BaseModel):
    id: int
    address: str
    port: int
    configured: bool
    latest: ResultView | None


async def session(request: Request) -> AsyncIterator[AsyncSession]:
    try:
        async with AsyncSession(request.app.state.engine) as db:
            yield db
    except SQLAlchemyError:
        raise HTTPException(503, "Monitoring data unavailable") from None


Database = Annotated[AsyncSession, Depends(session)]
Limit = Annotated[int, Query(ge=1, le=100)]
TargetId = Annotated[int, Path(ge=1, le=2_147_483_647)]


@router.get("")
async def targets(
    request: Request,
    db: Database,
    limit: Limit = 50,
    after: Annotated[int, Query(ge=0, le=2_147_483_647)] = 0,
) -> list[TargetView]:
    latest_id = (
        select(CheckResult.id)
        .where(CheckResult.target_id == Target.id)
        .order_by(CheckResult.id.desc())
        .limit(1)
        .correlate(Target)
        .scalar_subquery()
    )
    rows = await db.execute(
        select(Target, CheckResult)
        .outerjoin(CheckResult, CheckResult.id == latest_id)
        .where(Target.id > after)
        .order_by(Target.id)
        .limit(limit)
    )
    return [
        TargetView(
            id=row.id,
            address=row.address,
            port=row.port,
            configured=(row.address, row.port) in request.app.state.endpoints,
            latest=ResultView.model_validate(latest) if latest is not None else None,
        )
        for row, latest in rows
    ]


async def target_results(
    db: AsyncSession, target_id: int, limit: int, before: int | None = None
) -> list[ResultView]:
    if await db.get(Target, target_id) is None:
        raise HTTPException(404, "Unknown target")
    query = select(CheckResult).where(CheckResult.target_id == target_id)
    if before is not None:
        query = query.where(CheckResult.id < before)
    rows = await db.scalars(query.order_by(CheckResult.id.desc()).limit(limit))
    return [ResultView.model_validate(row) for row in rows]


@router.get("/{target_id}/status")
async def status(target_id: TargetId, db: Database) -> ResultView | None:
    results = await target_results(db, target_id, 1)
    return results[0] if results else None


@router.get("/{target_id}/history")
async def history(
    target_id: TargetId,
    db: Database,
    limit: Limit = 50,
    before: Annotated[int | None, Query(gt=0, le=9_223_372_036_854_775_807)] = None,
) -> list[ResultView]:
    return await target_results(db, target_id, limit, before)
