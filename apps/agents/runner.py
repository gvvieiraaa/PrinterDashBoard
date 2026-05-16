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
