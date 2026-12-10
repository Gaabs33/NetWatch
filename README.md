# NetWatch

[![Foundation CI](https://github.com/Gaabs33/NetWatch/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Gaabs33/NetWatch/actions/workflows/ci.yml)

NetWatch is a self-hosted infrastructure monitoring project. The API reports its own health and records TCP availability and latency for explicitly configured endpoints. The local dashboard displays endpoint status, stale observations, recent TCP attempt times and paginated history. See [the roadmap](docs/ROADMAP.md) for release scope and planned features.

## Run locally

For an existing M0.1 volume, apply the schema grant below before upgrading. For a new installation, install Docker with Compose v2. Copy `.env.example` to `.env` and fill in all three values with different randomly generated passwords (for example, 32 random bytes encoded as hex). Keep this file private. PostgreSQL uses these values when initializing a new volume.

```sh
docker compose config -q
docker compose up --build -d
```

Open **http://127.0.0.1:8080**. The dashboard checks both health endpoints and loads monitoring results on load, every 30 seconds and when you select **Check again**. Select an endpoint to see its paginated history and connection-attempt chart. Status is stale after three minutes without a new observation; history percentages refer only to the displayed page. The web server forwards same-origin API requests. The API is also available on loopback port 8000. PostgreSQL has no published port.

| Endpoint | Success | Failure |
| --- | --- | --- |
| `/api/v1/health/live` | 200, `{"status":"alive"}` when the API serves requests | Independent of PostgreSQL |
| `/api/v1/health/ready` | 200, `{"status":"ready"}` after `SELECT 1` | 503, `{"status":"unavailable"}` on database failure or timeout |

The FastAPI modular monolith shares one bounded SQLAlchemy pool. Readiness has a three-second deadline. Compose waits for PostgreSQL and Alembic migrations before starting the API.

```sh
docker compose run --rm migrate alembic upgrade head
docker compose run --rm migrate alembic current --check-heads
docker compose down
```

Stopping the stack preserves the database volume. Editing the environment file alone does not rotate credentials in an existing database. See [development commands](CONTRIBUTING.md) and [the security policy](SECURITY.md).

Licensed under the [MIT License](LICENSE).

## TCP monitoring (M0.2a)

For an **existing M0.1 volume**, run this one-time grant with the existing database before upgrading. Fresh volumes receive it at initialization.

```sh
docker compose up -d db
docker compose exec db psql -U postgres -d netwatch -v ON_ERROR_STOP=1 -c "GRANT USAGE ON SCHEMA public TO netwatch"
```

Monitoring is off by default. To monitor an endpoint you own, set all three values in the local environment file. Example for a single authorized server:

```dotenv
NETWATCH_CIDRS=10.20.30.40/32
NETWATCH_PORTS=443
NETWATCH_TARGETS='[{"address":"10.20.30.40","port":443}]'
```

Recreate the API with `docker compose up -d --build`. Use **one API process** per database. The worker checks at startup, then waits 60 seconds after each cycle. It checks up to four endpoints concurrently with a two-second connection deadline. Latency measures elapsed connection-attempt time in milliseconds, including failed attempts. No application data is sent. Shutdown cancels active probes and closes sockets before disposing of the database pool.

CIDRs and ports are comma-separated allowlists. Provide at most 64 distinct literal IP/port pairs. The worker never enumerates a range. It accepts native global unicast IPv6 and eligible public or RFC1918 IPv4 addresses. Local, metadata, shared, multicast, reserved and IPv6 transition destinations are excluded. Invalid configuration prevents startup. Restrict network egress to approved destinations as an independent control.

| GET endpoint | Result |
| --- | --- |
| `/api/v1/targets?after=0&limit=50` | Persisted targets in ascending ID order, including configuration state and latest observation (or null). |
| `/api/v1/targets/{id}/status` | Most recent observation, or JSON null before the first result. |
| `/api/v1/targets/{id}/history?limit=50` | Newest first. Pass the last result ID as exclusive `before` cursor for the next page. |

Unknown targets return 404. Page sizes are 1–100. Removing a target from configuration stops new checks after restart and preserves its history. Results accumulate in the PostgreSQL volume; monitor disk usage. This is a single-operator local tool, not a hosted multi-user service. Do not expose the ports publicly. Persistent alert delivery, automatic retention, authentication and discovery are outside this increment.
