import os

from sqlalchemy import URL, text
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine


def database_url() -> URL:
    return URL.create(
        "postgresql+psycopg",
        username=os.getenv("POSTGRES_USER", "netwatch"),
        password=os.environ["POSTGRES_PASSWORD"],
        host=os.getenv("POSTGRES_HOST", "db"),
        port=int(os.getenv("POSTGRES_PORT", "5432")),
        database="netwatch",
    )


def make_engine() -> AsyncEngine:
    return create_async_engine(
        database_url(),
        pool_size=2,
        max_overflow=0,
        pool_timeout=1,
        connect_args={"connect_timeout": 2, "options": "-c statement_timeout=1500"},
        hide_parameters=True,
    )


async def check_database(engine: AsyncEngine) -> None:
    async with engine.connect() as connection:
        await connection.execute(text("SELECT 1"))
