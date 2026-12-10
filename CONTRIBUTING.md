# Contributing

Use a feature branch, focused Conventional Commits and a pull request against `main`. Describe the user-visible change and record which checks ran. Update the lockfile when changing dependencies.

## API

From `backend/`, with Python 3.12 and uv 0.13.13:

```sh
uv sync --locked
uv run --locked ruff check .
uv run --locked ruff format --check .
uv run --locked mypy
uv run --locked pytest -q
uv run --locked bandit -qr app migrations
uv run --locked python -m pip_audit
```

Run the API and database with Compose as described in the README. For new schema changes, use Alembic migrations. Keep passwords out of migration files and URLs in logs.

## UI

From `frontend/`, with Node 24 and npm:

```sh
npm ci --ignore-scripts
npm run lint
npm run typecheck
npm test
npm run build
npm audit
npm run dev
```

Vite's local dev server proxies API requests to the Compose API at `127.0.0.1:8000`. CI also exercises the built UI, migrations, and health endpoints with the database online and offline.
