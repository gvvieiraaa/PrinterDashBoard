# Agents Control UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an `/agents` page to the PrinterDashBoard dashboard that lets the user trigger, monitor, and inspect all 7 marketplace agents, by moving the marketplace-agents Python project into this monorepo as `apps/agents/` and fronting it with a FastAPI server.

**Architecture:** FastAPI server at `apps/agents/server.py` (port 8001, localhost only, API-key auth) wraps the 7 agents. Next.js API route `app/api/agents/[...path]/route.ts` proxies all browser requests to it, injecting the API key server-side and wrapping responses in `{ success: true, data }` so `apiClient` can unwrap them. The `/agents` page polls `GET /api/agents` every 5 s while any agent is running.

**Tech Stack:** Python 3.11, FastAPI, uvicorn, pytest; Next.js 15 App Router, TypeScript, `concurrently` (root dev script).

---

## File Map

**New Python files (apps/agents/):**
| File | Responsibility |
|---|---|
| `runner.py` | `RunExecutor`: spawns agents in threads, captures logs, persists run records |
| `server.py` | FastAPI app: 4 endpoints, API-key middleware, delegates to `RunExecutor` |
| `tests/test_runner.py` | Unit tests for RunExecutor and AutoStdin |
| `tests/test_server.py` | Unit tests for all 4 FastAPI endpoints |

**New Next.js files (apps/web/):**
| File | Responsibility |
|---|---|
| `app/api/agents/[...path]/route.ts` | Proxy: adds API key, wraps FastAPI JSON in `{success,data}` |
| `app/agents/page.tsx` | `/agents` page (client component, uses useAgents) |
| `lib/api/agents.ts` | Typed fetch wrappers for all 4 endpoints |
| `hooks/use-agents.ts` | Polls every 5 s while any agent is running |
| `components/agents/agent-card.tsx` | Card with status badge, Run + Logs buttons |
| `components/agents/agent-slide-over.tsx` | Slide-over: run history + log viewer |
| `components/agents/onboarding-form.tsx` | Form for onboarding agent inputs |

**Modified files:**
| File | Change |
|---|---|
| `apps/web/lib/api/types.ts` | Add `AgentStatus`, `AgentRunSummary`, `AgentRun` interfaces |
| `apps/web/components/layout/sidebar.tsx` | Add Agents nav link |
| `package.json` (root) | Add `concurrently`, update `dev` script |
| `.env.example` | Add `AGENTS_API_KEY`, `AGENTS_API_URL` |
| `.gitignore` | Add `apps/agents/data/runs/`, `apps/agents/__pycache__/`, `.superpowers/` |

---

### Task 1: Copy marketplace-agents into apps/agents/

**Files:**
- Create: `apps/agents/` (directory — all contents copied from `../marketplace-agents/`)

- [ ] **Step 1: Copy all agent source files**

```powershell
$src = "C:\Users\GuhVa\projects\marketplace-agents"
$dst = "C:\Users\GuhVa\projects\PrinterDashBoard\apps\agents"
New-Item -ItemType Directory -Force $dst
Copy-Item "$src\agents" "$dst\agents" -Recurse -Force
Copy-Item "$src\clients" "$dst\clients" -Recurse -Force
Copy-Item "$src\core" "$dst\core" -Recurse -Force
Copy-Item "$src\config" "$dst\config" -Recurse -Force
Copy-Item "$src\marketplaces" "$dst\marketplaces" -Recurse -Force
Copy-Item "$src\models" "$dst\models" -Recurse -Force
Copy-Item "$src\research" "$dst\research" -Recurse -Force
Copy-Item "$src\utils" "$dst\utils" -Recurse -Force
Copy-Item "$src\data\products.json" "$dst\data\products.json" -Force
Copy-Item "$src\requirements.txt" "$dst\requirements.txt" -Force
Copy-Item "$src\.env.example" "$dst\.env.example" -Force
New-Item -ItemType Directory -Force "$dst\tests"
Copy-Item "$src\tests\__init__.py" "$dst\tests\__init__.py" -Force
New-Item -ItemType Directory -Force "$dst\data\runs"
```

- [ ] **Step 2: Update .gitignore**

Append to `.gitignore` at the project root:

```
# Agents
apps/agents/data/runs/
apps/agents/__pycache__/
apps/agents/**/__pycache__/
apps/agents/.venv/
.superpowers/
```

- [ ] **Step 3: Commit**

```bash
git add apps/agents/ .gitignore
git commit -m "feat(agents): copy marketplace-agents source into apps/agents"
```

---

### Task 2: Python RunExecutor

**Files:**
- Create: `apps/agents/runner.py`
- Create: `apps/agents/tests/test_runner.py`

- [ ] **Step 1: Create `apps/agents/runner.py`**

```python
"""
runner.py — RunExecutor
Spawns agents in threads, captures stdout/stderr/stdin, persists run records.
"""
import io
import json
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

RUNS_DIR = Path(__file__).parent / "data" / "runs"

AGENT_CLASSES = {
    "listing":    "agents.listing_agent.ListingAgent",
    "pricing":    "agents.pricing_agent.PricingAgent",
    "orders":     "agents.order_agent.OrderAgent",
    "messaging":  "agents.messaging_agent.MessagingAgent",
    "analytics":  "agents.analytics_agent.AnalyticsAgent",
    "research":   "agents.research_agent.ResearchAgent",
    "onboarding": "agents.onboarding_agent.OnboardingAgent",
}

AGENT_DESCRIPTIONS = {
    "listing":    "Syncs product catalog to Shopee, ML, TikTok Shop",
    "pricing":    "Updates prices based on market data",
    "orders":     "Forwards paid orders to PrinterDashBoard API",
    "messaging":  "Auto-replies to buyer messages",
    "analytics":  "Aggregates sales analytics",
    "research":   "Scrapes markets for trending products and free 3D models",
    "onboarding": "Manually adds a product to the catalog and all platforms",
}

INTERACTIVE_AGENTS = {"research", "onboarding"}


class AutoStdin:
    """Replaces sys.stdin so agent input() calls return provided values headlessly.

    Iterates through `inputs` values in order, then falls back to 'yes' for
    any remaining yes/no approval prompts (used by ResearchAgent).
    """
    def __init__(self, inputs: dict[str, str]):
        self._values = list(inputs.values())
        self._index = 0

    def readline(self) -> str:
        if self._index < len(self._values):
            val = self._values[self._index]
            self._index += 1
            return val + "\n"
        return "yes\n"


class RunRecord:
    def __init__(self, run_id: str, agent: str):
        self.run_id = run_id
        self.agent = agent
        self.status = "running"
        self.started_at = datetime.now(timezone.utc).isoformat()
        self.finished_at: Optional[str] = None
        self.duration_s: Optional[float] = None
        self.result: dict = {}
        self.logs = ""
        self.error: Optional[str] = None

    def to_dict(self) -> dict:
        return {
            "run_id": self.run_id,
            "agent": self.agent,
            "status": self.status,
            "started_at": self.started_at,
            "finished_at": self.finished_at,
            "duration_s": self.duration_s,
            "result": self.result,
            "logs": self.logs,
            "error": self.error,
        }


class RunExecutor:
    def __init__(self):
        self._executor = ThreadPoolExecutor(max_workers=7)
        self._running: dict[str, RunRecord] = {}
        self._lock = threading.Lock()
        RUNS_DIR.mkdir(parents=True, exist_ok=True)

    def is_running(self, agent: str) -> bool:
        with self._lock:
            return agent in self._running

    def start(self, agent: str, inputs: Optional[dict[str, str]] = None) -> str:
        ts = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
        run_id = f"{agent}-{ts}"
        record = RunRecord(run_id, agent)
        with self._lock:
            self._running[agent] = record
        self._executor.submit(self._run, agent, inputs or {}, record)
        return run_id

    def get_last_run(self, agent: str) -> Optional[dict]:
        agent_dir = RUNS_DIR / agent
        if not agent_dir.exists():
            return None
        files = sorted(agent_dir.glob("*.json"), reverse=True)
        if not files:
            return None
        with open(files[0]) as f:
            return json.load(f)

    def get_runs(self, agent: str, limit: int = 20) -> list[dict]:
        agent_dir = RUNS_DIR / agent
        if not agent_dir.exists():
            return []
        files = sorted(agent_dir.glob("*.json"), reverse=True)[:limit]
        results = []
        for path in files:
            with open(path) as f:
                data = json.load(f)
            data.pop("logs", None)  # omit logs from list view
            results.append(data)
        return results

    def get_run(self, agent: str, run_id: str) -> Optional[dict]:
        path = RUNS_DIR / agent / f"{run_id}.json"
        if not path.exists():
            return None
        with open(path) as f:
            return json.load(f)

    def _import_cls(self, dotted: str):
        module_path, cls_name = dotted.rsplit(".", 1)
        import importlib
        return getattr(importlib.import_module(module_path), cls_name)

    def _run(self, agent: str, inputs: dict[str, str], record: RunRecord):
        buf = io.StringIO()
        orig_stdout = sys.stdout
        orig_stderr = sys.stderr
        orig_stdin = sys.stdin
        start = datetime.now(timezone.utc)
        try:
            sys.stdout = buf
            sys.stderr = buf
            sys.stdin = AutoStdin(inputs)
            cls = self._import_cls(AGENT_CLASSES[agent])
            result = cls().run()
            record.result = result if isinstance(result, dict) else {"output": str(result)}
            record.status = "ok"
        except Exception as exc:
            import traceback
            buf.write(traceback.format_exc())
            record.status = "failed"
            record.error = str(exc)
        finally:
            sys.stdout = orig_stdout
            sys.stderr = orig_stderr
            sys.stdin = orig_stdin
            finished = datetime.now(timezone.utc)
            record.finished_at = finished.isoformat()
            record.duration_s = round((finished - start).total_seconds(), 2)
            record.logs = buf.getvalue()
            self._persist(record)
            with self._lock:
                self._running.pop(agent, None)

    def _persist(self, record: RunRecord):
        agent_dir = RUNS_DIR / record.agent
        agent_dir.mkdir(parents=True, exist_ok=True)
        path = agent_dir / f"{record.run_id}.json"
        with open(path, "w") as f:
            json.dump(record.to_dict(), f, indent=2)
```

- [ ] **Step 2: Create `apps/agents/tests/test_runner.py`**

```python
import sys
import time
import json
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

sys.path.insert(0, str(Path(__file__).parent.parent))
from runner import RunExecutor, AutoStdin


def test_auto_stdin_returns_provided_values_in_order():
    stdin = AutoStdin({"name": "Vase", "cost": "15"})
    assert stdin.readline() == "Vase\n"
    assert stdin.readline() == "15\n"


def test_auto_stdin_falls_back_to_yes():
    stdin = AutoStdin({})
    assert stdin.readline() == "yes\n"
    assert stdin.readline() == "yes\n"


def test_auto_stdin_falls_back_to_yes_after_exhausting_inputs():
    stdin = AutoStdin({"x": "val"})
    stdin.readline()  # consumes "val"
    assert stdin.readline() == "yes\n"


def test_run_executor_ok(tmp_path):
    import runner as runner_module
    orig = runner_module.RUNS_DIR
    runner_module.RUNS_DIR = tmp_path / "runs"

    try:
        executor = RunExecutor()
        mock_cls = MagicMock(return_value=MagicMock(run=MagicMock(return_value={"done": True})))

        with patch.object(executor, "_import_cls", return_value=mock_cls):
            run_id = executor.start("listing")
            time.sleep(0.3)

        record = executor.get_run("listing", run_id)
        assert record is not None
        assert record["status"] == "ok"
        assert record["result"] == {"done": True}
        assert record["error"] is None
        assert isinstance(record["logs"], str)
    finally:
        runner_module.RUNS_DIR = orig


def test_run_executor_captures_failure(tmp_path):
    import runner as runner_module
    orig = runner_module.RUNS_DIR
    runner_module.RUNS_DIR = tmp_path / "runs"

    try:
        executor = RunExecutor()
        mock_cls = MagicMock(return_value=MagicMock(run=MagicMock(side_effect=RuntimeError("boom"))))

        with patch.object(executor, "_import_cls", return_value=mock_cls):
            run_id = executor.start("listing")
            time.sleep(0.3)

        record = executor.get_run("listing", run_id)
        assert record["status"] == "failed"
        assert "boom" in record["error"]
        assert "boom" in record["logs"]
    finally:
        runner_module.RUNS_DIR = orig


def test_run_executor_is_running_clears_on_finish(tmp_path):
    import runner as runner_module
    orig = runner_module.RUNS_DIR
    runner_module.RUNS_DIR = tmp_path / "runs"

    try:
        executor = RunExecutor()
        mock_cls = MagicMock(return_value=MagicMock(run=MagicMock(return_value={})))

        with patch.object(executor, "_import_cls", return_value=mock_cls):
            executor.start("listing")
            assert executor.is_running("listing")
            time.sleep(0.3)

        assert not executor.is_running("listing")
    finally:
        runner_module.RUNS_DIR = orig


def test_get_runs_excludes_logs(tmp_path):
    import runner as runner_module
    orig = runner_module.RUNS_DIR
    runner_module.RUNS_DIR = tmp_path / "runs"

    try:
        executor = RunExecutor()
        mock_cls = MagicMock(return_value=MagicMock(run=MagicMock(return_value={})))

        with patch.object(executor, "_import_cls", return_value=mock_cls):
            executor.start("listing")
            time.sleep(0.3)

        runs = executor.get_runs("listing")
        assert len(runs) == 1
        assert "logs" not in runs[0]
    finally:
        runner_module.RUNS_DIR = orig
```

- [ ] **Step 3: Run tests**

```bash
cd apps/agents
python -m pytest tests/test_runner.py -v
```

Expected: 5 tests pass.

- [ ] **Step 4: Commit**

```bash
git add apps/agents/runner.py apps/agents/tests/test_runner.py
git commit -m "feat(agents): add RunExecutor with log capture and run persistence"
```

---

### Task 3: FastAPI server

**Files:**
- Create: `apps/agents/server.py`
- Create: `apps/agents/tests/test_server.py`
- Modify: `apps/agents/requirements.txt`

- [ ] **Step 1: Add FastAPI dependencies to `apps/agents/requirements.txt`**

Append to the existing file:

```
fastapi>=0.111.0
uvicorn>=0.29.0
```

- [ ] **Step 2: Install new deps**

```bash
cd apps/agents
pip install fastapi uvicorn
```

- [ ] **Step 3: Create `apps/agents/server.py`**

```python
"""
server.py — FastAPI entry point
Run: uvicorn server:app --reload --port 8001
"""
import os

from fastapi import Depends, FastAPI, HTTPException, Security
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security.api_key import APIKeyHeader
from pydantic import BaseModel

from runner import AGENT_CLASSES, AGENT_DESCRIPTIONS, INTERACTIVE_AGENTS, RunExecutor

API_KEY = os.environ.get("AGENTS_API_KEY", "")
_api_key_header = APIKeyHeader(name="X-API-Key", auto_error=True)

app = FastAPI(title="Marketplace Agents API", docs_url=None, redoc_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

executor = RunExecutor()


def _verify_key(key: str = Security(_api_key_header)) -> str:
    if API_KEY and key != API_KEY:
        raise HTTPException(status_code=403, detail="Invalid API key")
    return key


def _agent_status(agent: str) -> dict:
    agent_type = "interactive" if agent in INTERACTIVE_AGENTS else "scheduled"
    if executor.is_running(agent):
        return {
            "agent": agent,
            "status": "running",
            "description": AGENT_DESCRIPTIONS[agent],
            "type": agent_type,
            "last_run": None,
        }
    last = executor.get_last_run(agent)
    return {
        "agent": agent,
        "status": last["status"] if last else "idle",
        "description": AGENT_DESCRIPTIONS[agent],
        "type": agent_type,
        "last_run": last,
    }


class RunInput(BaseModel):
    inputs: dict[str, str] = {}


@app.get("/api/agents", dependencies=[Depends(_verify_key)])
def list_agents() -> list[dict]:
    return [_agent_status(name) for name in AGENT_CLASSES]


@app.post("/api/agents/{name}/run", dependencies=[Depends(_verify_key)])
def run_agent(name: str, body: RunInput) -> dict:
    if name not in AGENT_CLASSES:
        raise HTTPException(status_code=404, detail=f"Unknown agent: {name}")
    if executor.is_running(name):
        raise HTTPException(status_code=409, detail="Agent is already running")
    run_id = executor.start(name, body.inputs)
    return {"run_id": run_id, "agent": name, "status": "running"}


@app.get("/api/agents/{name}/runs", dependencies=[Depends(_verify_key)])
def get_runs(name: str) -> list[dict]:
    if name not in AGENT_CLASSES:
        raise HTTPException(status_code=404, detail=f"Unknown agent: {name}")
    return executor.get_runs(name)


@app.get("/api/agents/{name}/runs/{run_id}", dependencies=[Depends(_verify_key)])
def get_run(name: str, run_id: str) -> dict:
    if name not in AGENT_CLASSES:
        raise HTTPException(status_code=404, detail=f"Unknown agent: {name}")
    record = executor.get_run(name, run_id)
    if not record:
        raise HTTPException(status_code=404, detail=f"Run not found: {run_id}")
    return record
```

- [ ] **Step 4: Create `apps/agents/tests/test_server.py`**

```python
import os
import sys
from pathlib import Path
from unittest.mock import patch

import pytest

os.environ["AGENTS_API_KEY"] = "test-key"
sys.path.insert(0, str(Path(__file__).parent.parent))

from fastapi.testclient import TestClient
from server import app

client = TestClient(app, raise_server_exceptions=False)
HEADERS = {"X-API-Key": "test-key"}


def test_list_agents_returns_seven():
    response = client.get("/api/agents", headers=HEADERS)
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 7
    names = [a["agent"] for a in data]
    for expected in ["listing", "pricing", "orders", "messaging", "analytics", "research", "onboarding"]:
        assert expected in names


def test_list_agents_rejects_wrong_key():
    response = client.get("/api/agents", headers={"X-API-Key": "wrong"})
    assert response.status_code == 403


def test_list_agents_rejects_missing_key():
    response = client.get("/api/agents")
    assert response.status_code == 403


def test_run_unknown_agent_returns_404():
    response = client.post("/api/agents/ghost/run", json={}, headers=HEADERS)
    assert response.status_code == 404


def test_run_returns_run_id():
    from server import executor
    with patch.object(executor, "is_running", return_value=False), \
         patch.object(executor, "start", return_value="listing-20260516-120000"):
        response = client.post("/api/agents/listing/run", json={}, headers=HEADERS)
    assert response.status_code == 200
    body = response.json()
    assert body["run_id"] == "listing-20260516-120000"
    assert body["status"] == "running"


def test_run_returns_409_if_already_running():
    from server import executor
    with patch.object(executor, "is_running", return_value=True):
        response = client.post("/api/agents/listing/run", json={}, headers=HEADERS)
    assert response.status_code == 409


def test_get_runs_unknown_agent_returns_404():
    response = client.get("/api/agents/ghost/runs", headers=HEADERS)
    assert response.status_code == 404


def test_get_run_not_found_returns_404():
    from server import executor
    with patch.object(executor, "get_run", return_value=None):
        response = client.get("/api/agents/listing/runs/nonexistent-id", headers=HEADERS)
    assert response.status_code == 404
```

- [ ] **Step 5: Run all Python tests**

```bash
cd apps/agents
python -m pytest tests/ -v
```

Expected: 13 tests pass (5 runner + 8 server).

- [ ] **Step 6: Commit**

```bash
git add apps/agents/server.py apps/agents/tests/test_server.py apps/agents/requirements.txt
git commit -m "feat(agents): add FastAPI server with 4 endpoints and API key auth"
```

---

### Task 4: Dev setup

**Files:**
- Modify: `package.json` (root)
- Modify: `.env.example`

- [ ] **Step 1: Install concurrently**

```bash
pnpm add -D concurrently -w
```

Expected: `concurrently` appears in root `package.json` devDependencies.

- [ ] **Step 2: Update `dev` script in root `package.json`**

Find:
```json
"dev": "turbo dev",
```

Replace with:
```json
"dev": "concurrently \"turbo dev\" \"uvicorn server:app --reload --port 8001 --app-dir apps/agents\" --names web,agents --prefix-colors cyan,yellow",
```

- [ ] **Step 3: Add agent env vars to `.env.example`**

Append to `.env.example`:

```
# Agents FastAPI server
AGENTS_API_KEY="change-me-32-chars-minimum"
AGENTS_API_URL="http://127.0.0.1:8001"
```

- [ ] **Step 4: Add vars to your local `.env`**

```
AGENTS_API_KEY="dev-local-key"
AGENTS_API_URL="http://127.0.0.1:8001"
```

- [ ] **Step 5: Commit**

```bash
git add package.json pnpm-lock.yaml .env.example
git commit -m "chore: add concurrently to dev script, document agents env vars"
```

---

### Task 5: Next.js proxy route

**Files:**
- Create: `apps/web/app/api/agents/[...path]/route.ts`

Context: `apiClient` (in `lib/api/client.ts`) parses `{ success: true, data: T }`. FastAPI returns raw JSON. This proxy wraps all FastAPI responses in that envelope so `apiClient` can unwrap them. Errors from FastAPI (4xx/5xx) are re-wrapped as `{ success: false, error: { message } }`.

- [ ] **Step 1: Create `apps/web/app/api/agents/[...path]/route.ts`**

```typescript
import { assertOrgAccess } from '@/lib/api/assert-org-access';

const AGENTS_URL = process.env.AGENTS_API_URL ?? 'http://127.0.0.1:8001';
const AGENTS_KEY = process.env.AGENTS_API_KEY ?? '';

interface RouteParams {
  params: Promise<{ path: string[] }>;
}

async function proxy(request: Request, pathSegments: string[]): Promise<Response> {
  await assertOrgAccess(request);

  const incomingUrl = new URL(request.url);
  const target = `${AGENTS_URL}/api/agents/${pathSegments.join('/')}${incomingUrl.search}`;

  const body = request.method !== 'GET' ? await request.text() : undefined;

  let res: Response;
  try {
    res = await fetch(target, {
      method: request.method,
      headers: { 'X-API-Key': AGENTS_KEY, 'Content-Type': 'application/json' },
      body,
    });
  } catch {
    return Response.json(
      { success: false, error: { message: 'Agents server is offline' } },
      { status: 502 },
    );
  }

  const json = await res.json();

  if (!res.ok) {
    const message =
      typeof json === 'object' && json !== null && 'detail' in json
        ? String((json as Record<string, unknown>).detail)
        : `HTTP ${res.status}`;
    return Response.json(
      { success: false, error: { message } },
      { status: res.status },
    );
  }

  return Response.json({ success: true, data: json });
}

export async function GET(request: Request, { params }: RouteParams): Promise<Response> {
  const { path } = await params;
  return proxy(request, path);
}

export async function POST(request: Request, { params }: RouteParams): Promise<Response> {
  const { path } = await params;
  return proxy(request, path);
}
```

- [ ] **Step 2: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add "apps/web/app/api/agents/[...path]/route.ts"
git commit -m "feat(api): add proxy route for agents FastAPI server"
```

---

### Task 6: TypeScript types and API client

**Files:**
- Modify: `apps/web/lib/api/types.ts`
- Create: `apps/web/lib/api/agents.ts`

- [ ] **Step 1: Add agent types to `apps/web/lib/api/types.ts`**

Append to the end of the file:

```typescript
export interface AgentRunSummary {
  run_id: string;
  agent: string;
  status: 'running' | 'ok' | 'failed' | 'idle';
  started_at: string;
  finished_at: string | null;
  duration_s: number | null;
  result: Record<string, unknown>;
  error: string | null;
}

export interface AgentStatus {
  agent: string;
  status: 'running' | 'ok' | 'failed' | 'idle';
  description: string;
  type: 'scheduled' | 'interactive';
  last_run: AgentRunSummary | null;
}

export interface AgentRun extends AgentRunSummary {
  logs: string;
}
```

- [ ] **Step 2: Create `apps/web/lib/api/agents.ts`**

```typescript
import type { AgentStatus, AgentRunSummary, AgentRun } from './types';
import { apiClient } from './client';

export function fetchAgents() {
  return apiClient.get<AgentStatus[]>('/api/agents');
}

export function runAgent(name: string, inputs: Record<string, string> = {}) {
  return apiClient.post<{ run_id: string; agent: string; status: string }>(
    `/api/agents/${name}/run`,
    { inputs },
  );
}

export function fetchAgentRuns(name: string) {
  return apiClient.get<AgentRunSummary[]>(`/api/agents/${name}/runs`);
}

export function fetchAgentRun(name: string, runId: string) {
  return apiClient.get<AgentRun>(`/api/agents/${name}/runs/${runId}`);
}
```

- [ ] **Step 3: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/lib/api/types.ts apps/web/lib/api/agents.ts
git commit -m "feat(web): add AgentStatus types and agents API client"
```

---

### Task 7: useAgents hook

**Files:**
- Create: `apps/web/hooks/use-agents.ts`

Context: Polls `fetchAgents()` every 5 s while any agent has `status === 'running'`. Stops the interval when no agents are running. Accepts `initialAgents` so the page can pass server-fetched data without a loading flash.

- [ ] **Step 1: Create `apps/web/hooks/use-agents.ts`**

```typescript
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchAgents } from '@/lib/api/agents';
import type { AgentStatus } from '@/lib/api/types';

const POLL_INTERVAL_MS = 5_000;

export function useAgents(initialAgents: AgentStatus[] = []) {
  const [agents, setAgents] = useState<AgentStatus[]>(initialAgents);
  const [offline, setOffline] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await fetchAgents();
      setAgents(data);
      setOffline(false);

      const anyRunning = data.some((a) => a.status === 'running');
      if (anyRunning && !intervalRef.current) {
        intervalRef.current = setInterval(() => void refresh(), POLL_INTERVAL_MS);
      } else if (!anyRunning && intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    } catch {
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [refresh]);

  return { agents, offline, refresh };
}
```

- [ ] **Step 2: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/hooks/use-agents.ts
git commit -m "feat(web): add useAgents polling hook"
```

---

### Task 8: AgentCard component

**Files:**
- Create: `apps/web/components/agents/agent-card.tsx`

- [ ] **Step 1: Create `apps/web/components/agents/agent-card.tsx`**

```typescript
'use client';

import type { AgentStatus } from '@/lib/api/types';

interface AgentCardProps {
  agent: AgentStatus;
  onRun: () => void;
  onLogs: () => void;
}

const STATUS_BADGE: Record<AgentStatus['status'], React.JSX.Element> = {
  ok:      <span className="rounded bg-green-950 px-2 py-0.5 text-xs text-green-400">● OK</span>,
  running: <span className="rounded bg-amber-950 px-2 py-0.5 text-xs text-amber-400">⟳ Running</span>,
  failed:  <span className="rounded bg-red-950 px-2 py-0.5 text-xs text-red-400">✖ Failed</span>,
  idle:    <span className="rounded bg-slate-900 px-2 py-0.5 text-xs text-slate-500">○ Idle</span>,
};

const BORDER: Record<AgentStatus['status'], string> = {
  ok:      'border-white/10',
  running: 'border-amber-800/60',
  failed:  'border-red-900/60',
  idle:    'border-white/10',
};

export function AgentCard({ agent, onRun, onLogs }: AgentCardProps): React.JSX.Element {
  const lastRunText = agent.last_run
    ? `${timeAgo(agent.last_run.started_at)}${agent.last_run.error ? ` · ${agent.last_run.error.split('\n')[0]}` : ''}`
    : 'Never run';

  const runLabel =
    agent.status === 'running'
      ? '⟳ Running'
      : agent.agent === 'onboarding'
      ? '▶ Open Form'
      : '▶ Run Now';

  return (
    <div className={`rounded-3xl border ${BORDER[agent.status]} bg-[#0b1220]/85 p-5`}>
      <div className="mb-2 flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-white">{agentLabel(agent.agent)}</span>
        {STATUS_BADGE[agent.status]}
      </div>
      <p className="mb-3 text-xs text-slate-500">{agent.description}</p>
      <p className="mb-4 truncate text-xs text-slate-600" title={lastRunText}>{lastRunText}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onRun}
          disabled={agent.status === 'running'}
          className="flex-1 rounded-xl bg-[#1a2d4a] py-2 text-xs font-medium text-slate-200 transition hover:bg-[#213a5e] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {runLabel}
        </button>
        <button
          type="button"
          onClick={onLogs}
          className={`rounded-xl border px-3 py-2 text-xs transition ${
            agent.status === 'failed'
              ? 'border-red-900/60 text-red-400 hover:bg-red-950/30'
              : 'border-white/10 text-slate-500 hover:bg-white/5'
          }`}
        >
          Logs
        </button>
      </div>
    </div>
  );
}

function agentLabel(key: string): string {
  return key.charAt(0).toUpperCase() + key.slice(1) + ' Agent';
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
```

- [ ] **Step 2: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/components/agents/agent-card.tsx
git commit -m "feat(web): add AgentCard component"
```

---

### Task 9: AgentSlideOver and OnboardingForm

**Files:**
- Create: `apps/web/components/agents/onboarding-form.tsx`
- Create: `apps/web/components/agents/agent-slide-over.tsx`

Context: The codebase uses a `SlideOver` component pattern (see `apps/web/components/printers/printer-form-slide-over.tsx`). Check that file for the `SlideOver` import path before writing this task. The slide-over shows run history for scheduled/research agents and the onboarding form for the onboarding agent. Clicking a run entry fetches and displays its full logs.

- [ ] **Step 1: Check the existing SlideOver import path**

```bash
grep -r "SlideOver" apps/web/components --include="*.tsx" -l
grep "from.*SlideOver\|import.*SlideOver" apps/web/components/printers/printer-form-slide-over.tsx
```

Note the import path — use it in Step 3.

- [ ] **Step 2: Create `apps/web/components/agents/onboarding-form.tsx`**

```typescript
'use client';

import { useState } from 'react';

import { runAgent } from '@/lib/api/agents';

interface OnboardingFormProps {
  onSuccess: (runId: string) => void;
}

interface FormState {
  name: string;
  description: string;
  material: string;
  dimensions: string;
  weight: string;
  print_time: string;
  cost: string;
  price: string;
  tags: string;
  images: string;
}

const EMPTY: FormState = {
  name: '', description: '', material: 'PLA', dimensions: '',
  weight: '', print_time: '', cost: '', price: '', tags: '', images: '',
};

export function OnboardingForm({ onSuccess }: OnboardingFormProps): React.JSX.Element {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set(field: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit() {
    if (!form.name.trim() || !form.cost.trim()) return;
    setIsPending(true);
    setError(null);
    try {
      const result = await runAgent('onboarding', {
        'Product name (required)': form.name,
        'Short description (1–2 sentences)': form.description,
        'Material': form.material,
        'Dimensions in mm (e.g. 120x80x50) [optional]': form.dimensions,
        'Weight in grams [optional]': form.weight,
        'Estimated print time in hours [optional]': form.print_time,
        'Your production cost in R$ (required)': form.cost,
        'Desired selling price in R$ (we\'ll suggest one if blank)': form.price,
        'Tags / keywords, comma-separated [optional]': form.tags,
        'Image paths or URLs, comma-separated [optional]': form.images,
      });
      onSuccess(result.run_id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start agent');
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <Field label="Product Name *">
        <input className="input-dark" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Geometric Vase 200g" />
      </Field>
      <Field label="Description">
        <textarea className="input-dark resize-none" rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Material">
          <input className="input-dark" value={form.material} onChange={(e) => set('material', e.target.value)} />
        </Field>
        <Field label="Weight (g)">
          <input className="input-dark" type="number" min={0} value={form.weight} onChange={(e) => set('weight', e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Print time (h)">
          <input className="input-dark" type="number" min={0} step={0.1} value={form.print_time} onChange={(e) => set('print_time', e.target.value)} />
        </Field>
        <Field label="Dimensions (mm)">
          <input className="input-dark" value={form.dimensions} placeholder="120x80x50" onChange={(e) => set('dimensions', e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Cost (R$) *">
          <input className="input-dark" type="number" min={0} step={0.01} value={form.cost} onChange={(e) => set('cost', e.target.value)} />
        </Field>
        <Field label="Price (R$)">
          <input className="input-dark" type="number" min={0} step={0.01} placeholder="auto" value={form.price} onChange={(e) => set('price', e.target.value)} />
        </Field>
      </div>
      <Field label="Tags">
        <input className="input-dark" value={form.tags} placeholder="vase, geometric, decor" onChange={(e) => set('tags', e.target.value)} />
      </Field>
      <Field label="Images (paths or URLs)">
        <input className="input-dark" value={form.images} placeholder="/path/img.jpg or https://..." onChange={(e) => set('images', e.target.value)} />
      </Field>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button
        type="button"
        onClick={handleSubmit}
        disabled={!form.name.trim() || !form.cost.trim() || isPending}
        className="w-full rounded-2xl bg-[#8ef58a] py-3 text-sm font-semibold text-[#09111f] disabled:opacity-40"
      >
        {isPending ? 'Starting…' : '▶ Run Onboarding Agent'}
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs uppercase tracking-[0.18em] text-slate-500">{label}</label>
      {children}
    </div>
  );
}
```

- [ ] **Step 3: Create `apps/web/components/agents/agent-slide-over.tsx`**

Find the SlideOver component path from Step 1, then write:

```typescript
'use client';

import { useEffect, useState } from 'react';

import { fetchAgentRun, fetchAgentRuns, runAgent } from '@/lib/api/agents';
import type { AgentRun, AgentRunSummary, AgentStatus } from '@/lib/api/types';
import { OnboardingForm } from './onboarding-form';

// Replace this import with the actual SlideOver path found in Step 1
// e.g. import { SlideOver } from '@/components/ui/slide-over';
// If no shared SlideOver exists, implement an inline panel:

interface SlideOverProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

function SlideOverPanel({ open, onClose, title, children }: SlideOverProps): React.JSX.Element {
  if (!open) return <></>;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-md flex-col bg-[#08111f] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

interface AgentSlideOverProps {
  agent: AgentStatus | null;
  open: boolean;
  onClose: () => void;
  onRunStarted: () => void;
}

export function AgentSlideOver({ agent, open, onClose, onRunStarted }: AgentSlideOverProps): React.JSX.Element {
  const [runs, setRuns] = useState<AgentRunSummary[]>([]);
  const [selectedRun, setSelectedRun] = useState<AgentRun | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [view, setView] = useState<'history' | 'form'>('history');

  useEffect(() => {
    if (!agent || !open) return;
    setSelectedRun(null);
    setView(agent.agent === 'onboarding' ? 'form' : 'history');
    void fetchAgentRuns(agent.agent).then(setRuns).catch(() => setRuns([]));
  }, [agent, open]);

  async function handleRun() {
    if (!agent || isRunning) return;
    setIsRunning(true);
    try {
      await runAgent(agent.agent);
      onRunStarted();
      void fetchAgentRuns(agent.agent).then(setRuns).catch(() => {});
      setView('history');
    } finally {
      setIsRunning(false);
    }
  }

  async function handleSelectRun(run: AgentRunSummary) {
    if (selectedRun?.run_id === run.run_id) {
      setSelectedRun(null);
      return;
    }
    try {
      const full = await fetchAgentRun(run.agent, run.run_id);
      setSelectedRun(full);
    } catch {
      setSelectedRun(null);
    }
  }

  if (!agent) return <></>;

  return (
    <SlideOverPanel open={open} onClose={onClose} title={`${agentLabel(agent.agent)}`}>
      <p className="mb-4 text-xs text-slate-500">{agent.description}</p>

      {view === 'form' ? (
        <>
          <OnboardingForm onSuccess={() => { onRunStarted(); setView('history'); void fetchAgentRuns(agent.agent).then(setRuns); }} />
          <button onClick={() => setView('history')} className="mt-3 text-xs text-slate-500 hover:text-slate-300">
            ← View run history
          </button>
        </>
      ) : (
        <>
          {agent.agent !== 'onboarding' && (
            <button
              type="button"
              onClick={handleRun}
              disabled={agent.status === 'running' || isRunning}
              className="mb-5 w-full rounded-xl bg-[#1a2d4a] py-2.5 text-sm font-medium text-slate-200 hover:bg-[#213a5e] disabled:opacity-40"
            >
              {agent.status === 'running' || isRunning ? '⟳ Running…' : agent.agent === 'research' ? '▶ Run (auto-approve)' : '▶ Run Now'}
            </button>
          )}
          {agent.agent === 'onboarding' && (
            <button onClick={() => setView('form')} className="mb-5 w-full rounded-xl bg-[#1a2d4a] py-2.5 text-sm font-medium text-slate-200">
              ▶ Open Form
            </button>
          )}

          <p className="mb-3 text-xs uppercase tracking-widest text-slate-600">Run History</p>

          {runs.length === 0 && <p className="text-xs text-slate-600">No runs yet.</p>}

          <div className="space-y-2">
            {runs.map((run) => (
              <div key={run.run_id}>
                <button
                  type="button"
                  onClick={() => void handleSelectRun(run)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    run.status === 'failed' ? 'border-red-900/50' : 'border-white/8'
                  } hover:bg-white/5`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-medium ${run.status === 'ok' ? 'text-green-400' : run.status === 'failed' ? 'text-red-400' : 'text-amber-400'}`}>
                      {run.status === 'ok' ? '● OK' : run.status === 'failed' ? '✖ Failed' : '⟳ Running'}
                    </span>
                    <span className="text-xs text-slate-600">{timeAgo(run.started_at)}{run.duration_s != null ? ` · ${run.duration_s}s` : ''}</span>
                  </div>
                  {run.error && <p className="mt-1 truncate text-xs text-red-400">{run.error}</p>}
                </button>

                {selectedRun?.run_id === run.run_id && (
                  <pre className="mt-1 max-h-64 overflow-y-auto rounded-lg bg-black/50 p-3 font-mono text-[10px] leading-relaxed text-slate-400 whitespace-pre-wrap">
                    {selectedRun.logs || '(no output)'}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </SlideOverPanel>
  );
}

function agentLabel(key: string): string {
  return key.charAt(0).toUpperCase() + key.slice(1) + ' Agent';
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
```

- [ ] **Step 4: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/components/agents/
git commit -m "feat(web): add AgentSlideOver and OnboardingForm components"
```

---

### Task 10: /agents page and nav link

**Files:**
- Create: `apps/web/app/agents/page.tsx`
- Modify: `apps/web/components/layout/sidebar.tsx`

- [ ] **Step 1: Create `apps/web/app/agents/page.tsx`**

```typescript
'use client';

import { useState } from 'react';

import { AgentCard } from '@/components/agents/agent-card';
import { AgentSlideOver } from '@/components/agents/agent-slide-over';
import { runAgent } from '@/lib/api/agents';
import type { AgentStatus } from '@/lib/api/types';
import { useAgents } from '@/hooks/use-agents';

const SCHEDULED = ['listing', 'pricing', 'orders', 'messaging', 'analytics'];
const INTERACTIVE = ['research', 'onboarding'];

export default function AgentsPage(): React.JSX.Element {
  const { agents, offline, refresh } = useAgents();
  const [selected, setSelected] = useState<AgentStatus | null>(null);
  const [slideOpen, setSlideOpen] = useState(false);

  function openLogs(agent: AgentStatus) {
    setSelected(agent);
    setSlideOpen(true);
  }

  async function handleRun(agent: AgentStatus) {
    if (agent.agent === 'onboarding') {
      openLogs(agent);
      return;
    }
    try {
      await runAgent(agent.agent);
      void refresh();
    } catch {
      // error shown in card state on next refresh
    }
  }

  function agentByName(name: string): AgentStatus {
    return agents.find((a) => a.agent === name) ?? {
      agent: name,
      status: 'idle',
      description: '',
      type: INTERACTIVE.includes(name) ? 'interactive' : 'scheduled',
      last_run: null,
    };
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white">Marketplace Agents</h1>
          <p className="mt-1 text-sm text-slate-500">5 scheduled · 2 interactive</p>
        </div>
        {offline && (
          <span className="rounded-lg border border-red-900/50 bg-red-950/30 px-3 py-1.5 text-xs text-red-400">
            ⚠ Agents server offline
          </span>
        )}
      </div>

      <section>
        <p className="mb-4 text-xs uppercase tracking-widest text-slate-600">Scheduled</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {SCHEDULED.map((name) => {
            const agent = agentByName(name);
            return (
              <AgentCard
                key={name}
                agent={agent}
                onRun={() => void handleRun(agent)}
                onLogs={() => openLogs(agent)}
              />
            );
          })}
        </div>
      </section>

      <section>
        <p className="mb-4 text-xs uppercase tracking-widest text-slate-600">Interactive</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {INTERACTIVE.map((name) => {
            const agent = agentByName(name);
            return (
              <AgentCard
                key={name}
                agent={agent}
                onRun={() => void handleRun(agent)}
                onLogs={() => openLogs(agent)}
              />
            );
          })}
        </div>
      </section>

      <AgentSlideOver
        agent={selected}
        open={slideOpen}
        onClose={() => setSlideOpen(false)}
        onRunStarted={() => void refresh()}
      />
    </div>
  );
}
```

- [ ] **Step 2: Add Agents to sidebar navigation in `apps/web/components/layout/sidebar.tsx`**

Add the `Bot` icon import to the lucide-react import block:

```typescript
import {
  Activity,
  BarChart3,
  Bot,
  Home,
  Layers,
  LayoutGrid,
  Settings,
  ShoppingCart,
  Store,
  TimerReset,
  Wrench,
} from 'lucide-react';
```

Add the agents entry to the `navigation` array after `{ href: '/marketplace', label: 'Marketplace', icon: Store }`:

```typescript
  { href: '/agents', label: 'Agents', icon: Bot },
```

- [ ] **Step 3: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/agents/page.tsx apps/web/components/layout/sidebar.tsx
git commit -m "feat(web): add /agents page and sidebar nav link"
```

---

### Task 11: Final typecheck and manual verification

- [ ] **Step 1: Full typecheck**

```bash
pnpm typecheck
```

Expected: zero errors across all workspaces.

- [ ] **Step 2: Run all Python tests**

```bash
cd apps/agents
python -m pytest tests/ -v
```

Expected: 13 tests pass.

- [ ] **Step 3: Start dev server**

Add `AGENTS_API_KEY="dev-local-key"` and `AGENTS_API_URL="http://127.0.0.1:8001"` to `.env`, then:

```bash
pnpm dev
```

Expected: three processes start (web on 3000, connector, agents uvicorn on 8001).

- [ ] **Step 4: Verify agent list**

Open `http://localhost:3000/agents`. Expected:
- Sidebar shows "Agents" link (bot icon)
- Page shows 5 scheduled cards + 2 interactive cards
- All cards show `○ Idle` status (no runs yet)

- [ ] **Step 5: Verify scheduled agent run**

Click "Run Now" on the Listing Agent card. Expected:
- Card border turns amber, badge shows `⟳ Running`
- After a few seconds (or upon polling), badge turns `● OK` or `✖ Failed`
- Clicking "Logs" opens slide-over showing the run entry

- [ ] **Step 6: Verify onboarding form**

Click "Open Form" on Onboarding Agent card. Expected:
- Slide-over opens with all form fields
- Submit disabled until Name and Cost are filled
- After submit, slide-over transitions to run history

- [ ] **Step 7: Final commit if needed**

```bash
git status
# commit any unstaged files
```
