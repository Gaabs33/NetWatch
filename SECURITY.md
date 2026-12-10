# Security policy

Use GitHub's private vulnerability reporting feature when enabled, or contact the maintainer privately. Share affected versions, impact and redacted evidence. Keep credentials and sensitive details out of public issues.

## Foundation trust boundaries

This unauthenticated development stack trusts the local host and its Docker operators. Both published ports bind to loopback. The browser uses a same-origin reverse proxy. The API enables no cross-origin grants. The database runs on an internal network shared only with the migration and API containers.

Only the database container receives the bootstrap administrator credential. The migration login can create objects in the project schema. The API and its in-process worker share a login with schema usage, select access, column-limited inserts on the monitoring tables and sequence usage. Only the migrator creates or alters application tables. Neither application role has cluster administration privileges. The API and web processes run as non-root. Docker operators can inspect container environment variables. Restrict access to Docker, the database volume and the local environment file.

Health checks use a fixed database destination configured by the operator and a constant SQL statement. Error responses expose no exception details. Only operators with local configuration access can define targets. Read-only endpoints expose target addresses and history to local callers. Protect Docker and the local host accordingly.

## Future target authorization and SSRF controls

Before exposing target management over a network, require authenticated operators and server-side authorization for each target. Validate protocol, port and resolved IPv4/IPv6 addresses against the operator's explicit authorized ranges. Reject loopback, link-local, metadata and other protected destinations. Private networks require explicit authorization. Pin the validated address for each connection, revalidate redirects or disable them, and enforce egress restrictions, timeouts and rate limits.

## Browser boundary

Both the web proxy and API reject unexpected Host headers to reduce DNS rebinding risk. The API returns `Cache-Control: no-store`. These controls are defense in depth, not authentication: local applications and users can still read monitoring information. Do not publish the ports, use a remote tunnel, or put the service behind a public proxy. Keep the operator-configured target allowlist and independent network egress controls in place.
