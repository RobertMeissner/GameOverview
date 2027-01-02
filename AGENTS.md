# GameOverview — agent context

Personal game-library dashboard: scraper/enrichment backend (Spring Boot) plus Angular
frontend showing highest-ranked unplayed games. One-person PoC, WIP.

**Detailed guidelines:** See [`docs/ai_docs/AGENTS.md`](docs/ai_docs/AGENTS.md) for
architecture, coding rules, and build commands. This file is a high-level overview.

## Stack

| Part | Technology |
|------|------------|
| `apps/api` | Spring Boot 4, Java 25, Maven (`./mvnw`), SQLite via JPA, hexagonal package-by-feature |
| `apps/frontend` | Angular, npm, vitest |
| `scripts/` | Python one-off tools for store imports (uv) |

## Quick commands

```bash
make run          # start API + frontend
make test         # run all tests
make run-backend  # API only (port 8080)
make run-frontend # frontend only (port 4200)
```

## CI/CD

- **PR tests**: `.github/workflows/test-pr.yml` — frontend (vitest) + API (Maven verify)
- **Code quality**: `.github/workflows/qlty.yml` — Qlty analysis + coverage
- **Health check**: `.github/workflows/health-check.yml` — monthly scraper smoke test
- **Automerge**: `.github/workflows/automerge.yml` — dependabot PRs auto-merge on green CI
- **Dependabot**: `.github/dependabot.yml` — weekly, grouped (maven, npm, github-actions)
