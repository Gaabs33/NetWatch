# NetWatch portfolio demo

This branch provides a static, browser-only demonstration using synthetic data and RFC 5737 example addresses. No monitoring, API or database is deployed. The production monitoring branch is unchanged.

From this directory: `npm ci --ignore-scripts`, then `npm run lint`, `npm test`, and `VITE_NETWATCH_DEMO=true npm run build`. Serve `dist/` from a static HTTPS host. Never proxy demo requests to an actual monitoring instance.

The language selector supports English (default) and Brazilian Portuguese, with preference stored locally in the browser. No account or external translation service is needed.

The operations console provides separate overview, device search/filter, per-endpoint history, health and settings views. Monitoring remains browser-only and read-only. No new dependencies were added.

Service Desk is a tab-local, in-memory role simulation, not a real ticketing backend. It accepts fictional text only, with bounded fields and a 50-request cap. No attachments, email, network transmission, storage of ticket data, authentication, authorization, or cross-device synchronization. Reloading clears the queue. Do not use for actual support or personal data. The employee/technician views are intentionally not a security boundary.

Enterprise lab: 80 synthetic RFC 5737 endpoints, five departments, 50 fictional employees, inventory, logical topology, five selectable failure scenarios, current-state monitoring and regenerated sample history, asset-linked tickets, unresolved incident deduplication, illustrative SLA and tab-local audit events (100 scenario transitions maximum). Scenario restoration does not close tickets automatically. Employee filtering is a UI simulation, not authorization. All records vanish on reload; do not enter real information. No backend, sockets, agents, credential storage or notification service is enabled.
