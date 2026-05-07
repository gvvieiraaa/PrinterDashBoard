# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development
pnpm dev                  # Start all apps (web + connector) via Turborepo
pnpm build                # Build all workspaces
pnpm lint                 # Lint all packages
pnpm typecheck            # Type-check all packages
pnpm format               # Check formatting with Prettier
pnpm format:write         # Auto-format with Prettier

# Database
pnpm db:generate          # Regenerate Prisma Client after schema changes
pnpm db:migrate:dev       # Create and apply migrations
pnpm db:seed              # Seed initial data
pnpm db:studio            # Open Prisma Studio GUI
```

There are no automated tests yet. Type-checking (`pnpm typecheck`) is the primary correctness check.

## Architecture

This is a **pnpm + Turborepo monorepo** for managing Bambu Lab 3D printer farms.

```
apps/web/          # Next.js 15 control plane (App Router)
apps/connector/    # Long-running Node.js runtime for printer communication
packages/shared/   # Enums, Zod schemas, domain contracts (built library)
packages/ui/       # Reusable React components, no business logic (built library)
packages/config/   # Shared ESLint & Prettier presets
prisma/            # Schema, migrations, seed
```

Path aliases: `@print-farm/shared` and `@print-farm/ui` (defined in `tsconfig.base.json`).

### apps/web — Layered architecture

```
app/              # Next.js pages and API route handlers
lib/              # Frontend utilities, typed API client, auth, DTOs, errors
server/           # Backend-only code (never imported by browser bundles)
  repositories/   # Prisma data access — one file per entity
  services/       # Business logic — orchestrate repositories and policies
  policies/       # Domain rules (job transitions, eligibility)
  mappers/        # Entity → DTO transformation
  queue/          # BullMQ integration (Redis-backed job queues)
  events/         # Domain event base
components/       # React UI components
```

Data flows: `API route handler → service → repository → Prisma`. Entities are mapped to DTOs by `server/mappers/` before being sent to the client. Validation happens at the API boundary using Zod schemas from `@print-farm/shared`.

### Authentication

- JWT stored in an `httpOnly` cookie named `bf_session`.
- `middleware.ts` protects all routes except `/login`, `/api/auth/*`, and `/api/connectors/*`.
- `lib/api/assert-org-access.ts` enforces multi-tenant isolation — call it before any operation that touches org-scoped data.

### apps/connector

A standalone Node.js service (ES modules) responsible for heartbeats, queue observation, and job dispatch. Communicates with `apps/web` via HTTP. Currently uses a **mock Bambu adapter** (`BAMBU_ADAPTER=mock`); real vendor integration is not yet implemented.

### Database (Prisma + PostgreSQL)

Key relationships: `Organization → User, Location, Printer, Project, Job, QueueEntry, ConnectorNode, Alert`. Jobs reference an optional `Printer` (supports global queue). `QueueEntry` drives dispatch; `JobAttempt` records history. `PrinterStatusSnapshot` is time-series state; `PrinterEvent` is discrete events.

Run `pnpm db:generate` after any schema change before running the app.

## gstack

Use the `/browse` skill from gstack for all web browsing. Never use `mcp__claude-in-chrome__*` tools directly.

Available gstack skills:
`/office-hours`, `/plan-ceo-review`, `/plan-eng-review`, `/plan-design-review`, `/design-consultation`, `/design-shotgun`, `/design-html`, `/review`, `/ship`, `/land-and-deploy`, `/canary`, `/benchmark`, `/browse`, `/connect-chrome`, `/qa`, `/qa-only`, `/design-review`, `/setup-browser-cookies`, `/setup-deploy`, `/setup-gbrain`, `/retro`, `/investigate`, `/document-release`, `/codex`, `/cso`, `/autoplan`, `/plan-devex-review`, `/devex-review`, `/careful`, `/freeze`, `/guard`, `/unfreeze`, `/gstack-upgrade`, `/learn`

## Environment Variables

Copy `.env.example` to `.env` and fill in:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `AUTH_SECRET` | JWT signing secret (32+ characters) |
| `AUTH_SESSION_TTL_HOURS` | Session duration |
| `NEXT_PUBLIC_APP_NAME` | Display name in the UI |
| `CONNECTOR_NODE_NAME` | Identifier for the connector instance |
| `BAMBU_ADAPTER` | Set to `mock` for local development |
