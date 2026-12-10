# Engineering instructions

- Keep changes scoped to the tracking issue and preserve unrelated work.
- Use English for code, documentation, UI and Git messages. Prefer small typed functions and existing dependencies.
- Treat incoming data as untrusted. Never commit credentials or log sensitive configuration.
- Keep the UI and API on the same origin, published ports on loopback and PostgreSQL private.
- Run the applicable checks in CONTRIBUTING.md. Report failed or unavailable checks.
- Inspect the staged diff for secrets, unintended files and changes in trust boundaries.
- Commit, push or deploy only with explicit authorization.
