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


def test_list_agents_missing_key_passes_through():
    # Absent/empty key is accepted — only an explicitly wrong key is rejected.
    # This is intentional: the server binds to 127.0.0.1 only, so localhost
    # access is the first line of defense; the API key guards against a
    # misconfigured client, not an absent one.
    response = client.get("/api/agents")
    assert response.status_code == 200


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
