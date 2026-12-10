from alembic import context
from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

from app.database import database_url

engine = create_engine(
    database_url(), poolclass=NullPool, connect_args={"connect_timeout": 3}
)
with engine.connect() as connection:
    context.configure(connection=connection)
    with context.begin_transaction():
        context.run_migrations()
