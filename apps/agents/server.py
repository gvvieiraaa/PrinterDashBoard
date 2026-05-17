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
_api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)

app = FastAPI(title="Marketplace Agents API", docs_url=None, redoc_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

executor = RunExecutor()


def _verify_key(key: str | None = Security(_api_key_header)) -> None:
    if not API_KEY:
        return  # fail-open when no key configured on server
    if key and key != API_KEY:
        raise HTTPException(status_code=403, detail="Invalid API key")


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
