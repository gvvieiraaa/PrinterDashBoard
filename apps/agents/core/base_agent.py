"""
core/base_agent.py
------------------
Abstract base class all agents inherit from.
"""

from abc import ABC, abstractmethod
from utils.logger import get_logger


class BaseAgent(ABC):
    """All agents share this interface."""

    name: str = "BaseAgent"

    def __init__(self):
        self.logger = get_logger(self.name)

    @abstractmethod
    def run(self) -> dict:
        """Execute the agent's main task. Returns a result summary dict."""
        ...

    def log(self, msg: str):
        self.logger.info(f"[{self.name}] {msg}")

    def warn(self, msg: str):
        self.logger.warning(f"[{self.name}] ⚠ {msg}")

    def error(self, msg: str):
        self.logger.error(f"[{self.name}] ✖ {msg}")
