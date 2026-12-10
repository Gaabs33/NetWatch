# NetWatch portfolio demo

This branch provides a static, browser-only demonstration using synthetic data and RFC 5737 example addresses. No monitoring, API or database is deployed. The production monitoring branch is unchanged.

From this directory: `npm ci --ignore-scripts`, then `npm run lint`, `npm test`, and `VITE_NETWATCH_DEMO=true npm run build`. Serve `dist/` from a static HTTPS host. Never proxy demo requests to an actual monitoring instance.

The language selector supports English (default) and Brazilian Portuguese, with preference stored locally in the browser. No account or external translation service is needed.

The operations console provides separate overview, device search/filter, per-endpoint history, health and settings views. The demo remains browser-only and read-only. No new dependencies were added.
