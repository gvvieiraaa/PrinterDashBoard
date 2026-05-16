# Agents Control UI — Design Spec

**Date:** 2026-05-16
**Status:** Approved

---

## Goal

Add an `/agents` page to the PrinterDashBoard that lets the user trigger, monitor, and inspect the 7 marketplace agents on demand. The Python agents project (`marketplace-agents/`) is moved into this monorepo as `apps/agents/`. A FastAPI server wraps the agents with an HTTP API; the Next.js dashboard proxies all requests to it.

---

## Architecture

### Repository layout

The `marketplace-agents/` repo is moved into:

```
apps/agents/
  agents/                    # 7 agent files (unchanged)
    listing_agent.py
    pricing_agent.py
    order_agent.py
    messaging_agent.py
    analytics_agent.py
    research_agent.py
    onboarding_agent.py
  clients/
    dashboard_client.py
  core/
    base_agent.py
    llm.py
  config/
    settings.py
  marketplaces/
    mercadolivre/client.py
    shopee/client.py
    tiktokshop/client.py
  research/
    market_scraper.py
    model_finder.py
  utils/
    failed_orders.py
    logger.py
  data/
    products.json
    runs/                    # NEW: persisted run records per agent
  models/
    product.py
  tests/
  server.py                  # NEW: FastAPI entry point
  requirements.txt
  .env.example
```

### Services

| Service | Port | Process |
|---|---|---|
| Next.js web app | 3000 | `turbo dev` (existing) |
| Bambu connector | — | `turbo dev` (existing) |
| Agents FastAPI server | 8001 | `uvicorn apps/agents/server:app --port 8001` |

All three start together via `pnpm dev` using `concurrently` added to the root `package.json`.

### Communication

```
Browser → Next.js (port 3000) → Python FastAPI (port 8001, localhost only)
```

The browser never talks to Python directly. Next.js API routes at `app/api/agents/[...path]/route.ts` proxy all requests to `http://127.0.0.1:8001`, injecting `X-API-Key` from `AGENTS_API_KEY` env var server-side.

### Auth

- FastAPI server listens on `127.0.0.1:8001` only (not network-accessible).
- All endpoints require `X-API-Key` header matching `AGENTS_API_KEY`.
- Next.js reads `AGENTS_API_KEY` from `.env` and injects it on every proxy request.
- The browser sees only the Next.js session cookie (existing `bf_session`).

---

## Agents

### Scheduled agents (5)

Run autonomously with no user input. Triggered by Run button → `POST /api/agents/{name}/run` with empty body.

| Key | Class | Description |
|---|---|---|
| `listing` | `ListingAgent` | Syncs product catalog to Shopee, ML, TikTok Shop |
| `pricing` | `PricingAgent` | Updates prices based on market data |
| `orders` | `OrderAgent` | Forwards paid orders to PrinterDashBoard API |
| `messaging` | `MessagingAgent` | Auto-replies to buyer messages |
| `analytics` | `AnalyticsAgent` | Aggregates sales analytics |

### Interactive agents (2)

#### Research Agent

- No user input required.
- Scrapes marketplaces for trending products, finds free 3D models, generates SKU sheets.
- The original CLI has a mid-run approval step (`input("approve? [yes/no]")`). In the web UI this step is skipped — the agent runs to completion and saves its full report to `data/research/`. The user reviews the report via the run logs.
- Run button label: "Run (auto-approve)"

#### Onboarding Agent

- Requires product details before running.
- The slide-over shows a form with these fields:

| Field | Required | Default |
|---|---|---|
| Product name | Yes | — |
| Description | No | — |
| Material | No | PLA |
| Dimensions (mm) | No | — |
| Weight (g) | No | — |
| Print time (h) | No | — |
| Production cost (R$) | Yes | — |
| Selling price (R$) | No | auto |
| Tags | No | — |
| Images (paths/URLs) | No | — |

Submitted as JSON body to `POST /api/agents/onboarding/run`. The FastAPI server passes values into the agent, bypassing `input()` calls.

---

## FastAPI API Surface

Base URL (from Next.js proxy): `/api/agents`
Base URL (direct to Python): `http://127.0.0.1:8001/api/agents`

### Endpoints

```
GET  /api/agents
     → list all 7 agents with their last run status

POST /api/agents/{name}/run
     body: {} for scheduled agents
     body: { name, description, material, ... } for onboarding
     → starts the agent in a thread, returns run_id immediately
     → status 409 if agent is already running

GET  /api/agents/{name}/runs
     → last 20 run records for the agent (metadata only, no full logs)

GET  /api/agents/{name}/runs/{run_id}
     → full run record including logs field
```

### Run record schema

```json
{
  "run_id": "listing-20260516-163201",
  "agent": "listing",
  "status": "running | ok | failed",
  "started_at": "2026-05-16T16:32:01Z",
  "finished_at": "2026-05-16T16:32:18Z",
  "duration_s": 17,
  "result": {},
  "logs": "line1\nline2\n...",
  "error": null
}
```

Run records are persisted to `data/runs/{agent}/{run_id}.json` on completion. In-progress runs are tracked in memory only.

### Execution model

Each `POST /run` spawns the agent in a `ThreadPoolExecutor`. Agent stdout and stderr are captured to a `StringIO` buffer by patching `sys.stdout`/`sys.stderr` for the duration of the run. For agents that call `input()` (Research, Onboarding), `sys.stdin` is patched to a reader that returns `"yes"` for yes/no prompts and the provided form values for named prompts — this is how the Research agent's approval step auto-approves and how the Onboarding agent receives its form values without interactive I/O. On completion (success or exception), the run record is written to disk and the in-memory status is updated.

Only one concurrent run per agent is allowed (returns 409 if already running). Multiple different agents can run simultaneously.

---

## Next.js Dashboard

### New files

```
app/agents/
  page.tsx                          # server component, initial data fetch
app/api/agents/
  [...path]/
    route.ts                        # proxy to FastAPI, injects API key
components/agents/
  agent-card.tsx                    # card with status badge + buttons
  agent-slide-over.tsx              # slide-over: run history + log viewer
  onboarding-form.tsx               # form for onboarding agent inputs
hooks/
  use-agents.ts                     # polls GET /api/agents every 5s while any agent running
lib/api/
  agents.ts                         # typed fetch wrappers
```

### Page layout

Two sections on `/agents`:

1. **Scheduled Agents** — 3-column card grid (listing, pricing, orders, messaging, analytics)
2. **Interactive Agents** — 2-column card grid (research, onboarding)

Each card shows: agent name, description, status badge, last run summary, Run button, Logs button.

### Status badges

| Status | Color | Card border |
|---|---|---|
| `ok` | Green `● OK` | Default |
| `running` | Amber `⟳ Running` | Amber |
| `failed` | Red `✖ Failed` | Red |
| `idle` | Slate `○ Idle` | Default |

### Slide-over content

**Scheduled / Research agents:**
- Agent name + description header
- Run Now button
- Run history list (last 20 runs): each entry shows status, timestamp, duration
- Clicking a run entry expands its captured logs in a monospace block

**Onboarding agent:**
- Agent name + description header
- Input form (fields listed above)
- Submit button triggers the run and transitions to the history view

### Polling

`use-agents` hook polls `GET /api/agents` every 5 seconds while at least one agent has `status: running`. Polling stops when all agents are `ok`, `failed`, or `idle`. This gives near-real-time card updates without streaming complexity.

---

## Dev Setup Changes

### `package.json` (root)

Add `concurrently` to devDependencies. Update `dev` script:

```json
"dev": "concurrently \"turbo dev\" \"uvicorn apps/agents/server:app --reload --port 8001 --app-dir apps/agents\""
```

### `.env.example`

```
# Agents FastAPI server
AGENTS_API_KEY="change-me-32-chars-minimum"
AGENTS_API_URL="http://127.0.0.1:8001"
```

### `.gitignore`

Add:
```
apps/agents/data/runs/
apps/agents/__pycache__/
apps/agents/.venv/
.superpowers/
```

---

## Error Handling

- **Agent throws exception**: caught by the executor, status set to `failed`, exception traceback written to `logs` field.
- **Agent already running**: `POST /run` returns HTTP 409 with `{"error": "Agent is already running"}`.
- **Agent not found**: HTTP 404.
- **FastAPI unreachable**: Next.js proxy returns HTTP 502; dashboard shows a "Agents server offline" banner.
- **API key mismatch**: FastAPI returns HTTP 403.

---

## Testing

- Python: unit tests for the run executor (mock agent, assert log capture and file persistence).
- TypeScript: unit test for the proxy route handler (mock fetch, assert API key injection).
- Manual: `pnpm dev` starts all three services; open `/agents`, trigger each agent, verify card updates and log display.
