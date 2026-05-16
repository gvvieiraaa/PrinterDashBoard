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
