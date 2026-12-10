# NetWatch

[![Foundation CI](https://github.com/Gaabs33/NetWatch/actions/workflows/ci.yml/badge.svg?branch=feat%2Fm0.1-foundation)](https://github.com/Gaabs33/NetWatch/actions/workflows/ci.yml)

NetWatch is a self-hosted infrastructure monitoring project. The M0.1 foundation reports the health of its own API and PostgreSQL connection. See [the roadmap](docs/ROADMAP.md) for planned monitoring features.

## Run locally

Install Docker with Compose v2. Copy `.env.example` to `.env` and fill in all three values with different randomly generated passwords (for example, 32 random bytes encoded as hex). Keep this file private. PostgreSQL uses these values when initializing a new volume.

```sh
docker compose config -q
docker compose up --build -d
```

Open **http://127.0.0.1:8080**. The dashboard checks both endpoints on load and when you select **Check again**. The web server forwards same-origin API requests. The API is also available on loopback port 8000. PostgreSQL has no published port.

| Endpoint | Success | Failure |
| --- | --- | --- |
| `/api/v1/health/live` | 200, `{"status":"alive"}` when the API serves requests | Independent of PostgreSQL |
| `/api/v1/health/ready` | 200, `{"status":"ready"}` after `SELECT 1` | 503, `{"status":"unavailable"}` on database failure or timeout |

The FastAPI modular monolith shares one bounded SQLAlchemy pool. Readiness has a three-second deadline. Compose waits for PostgreSQL and the Alembic baseline before starting the API. The baseline records the revision without creating application tables.

```sh
docker compose run --rm migrate alembic upgrade head
docker compose run --rm migrate alembic current --check-heads
docker compose down
```

Stopping the stack preserves the database volume. Editing the environment file alone does not rotate credentials in an existing database. See [development commands](CONTRIBUTING.md) and [the security policy](SECURITY.md).

Licensed under the [MIT License](LICENSE).
