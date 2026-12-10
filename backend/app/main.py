import asyncio
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI, Request, Response
from sqlalchemy.exc import SQLAlchemyError
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.database import check_database, make_engine
from app.monitor import monitor
from app.monitor_api import router
from app.targets import configured_targets


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    targets = configured_targets()
    engine = make_engine()
    app.state.engine = engine
    app.state.endpoints = frozenset((t.address, t.port) for t in targets)
    worker = asyncio.create_task(monitor(engine, targets)) if targets else None
    try:
        yield
    finally:
        if worker is not None:
            worker.cancel()
            with suppress(asyncio.CancelledError):
                await worker
        await engine.dispose()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(router)
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "api"]
)


@app.middleware("http")
async def prevent_caching(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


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
