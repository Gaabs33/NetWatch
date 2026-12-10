import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from sqlalchemy.exc import SQLAlchemyError

from app.database import check_database, make_engine


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    engine = make_engine()
    app.state.engine = engine
    try:
        yield
    finally:
        await engine.dispose()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/api/v1/health/live")
async def live() -> dict[str, str]:
    return {"status": "alive"}


@app.get("/api/v1/health/ready")
async def ready(request: Request, response: Response) -> dict[str, str]:
    try:
        async with asyncio.timeout(3):
            await check_database(request.app.state.engine)
    except (SQLAlchemyError, TimeoutError, OSError):
        response.status_code = 503
        return {"status": "unavailable"}
    return {"status": "ready"}
