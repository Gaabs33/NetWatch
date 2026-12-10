# NetWatch

**Self-hosted infrastructure monitoring platform.**

NetWatch is an open-source project designed to help operators observe network availability, service health and infrastructure performance from a single interface, without requiring administrative access to an internet service provider's equipment.

> **Project status:** Early development. M0.1 (Foundation) is planned; monitoring capabilities are not yet implemented. Not ready for production use.

## Goals

- Monitor authorized devices and services through ICMP, TCP, HTTP and DNS checks.
- Track availability, latency and incidents over time.
- Provide an accessible dashboard for infrastructure health.
- Support optional authenticated agents and SNMP integrations in later milestones.
- Keep deployment reproducible, security-conscious and vendor-independent.

## Planned architecture

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Python, FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL |
| Local deployment | Docker Compose |
| Quality and CI | Automated tests, static analysis, dependency auditing, GitHub Actions |

The initial design is a modular monolith. Additional services will be introduced only when justified by requirements.

## Roadmap

| Milestone | Scope |
| --- | --- |
| M0.1 | Project foundation and health checks |
| M0.2 | Monitoring engine |
| M0.3 | Dashboard and live metrics |
| M0.4 | Authorized network discovery and topology |
| M0.5 | NetWatch Agent |
| M0.6 | Advanced monitoring and SNMP |
| M0.7 | Alerts and incident management |
| M0.8 | Authentication, authorization and audit trail |
| M0.9 | Quality, security and performance validation |
| M1.0 | Public release |

## Security and responsible use

NetWatch is intended for systems and networks that you own or are explicitly authorized to monitor. Administrative access to third-party equipment is not assumed. Security controls and safe defaults are part of the design from the first milestone.

## Getting started

Installation and development instructions will be added with the foundation milestone. There is no runnable release yet.

## License

MIT is the planned project license; the license file will be included in the foundation milestone.
