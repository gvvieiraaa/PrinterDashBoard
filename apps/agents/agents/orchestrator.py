"""
agents/orchestrator.py
-----------------------
Schedules and runs all agents. This is the entry point for automated runs.
"""

from apscheduler.schedulers.blocking import BlockingScheduler
from apscheduler.triggers.interval import IntervalTrigger
from rich.console import Console
from rich.panel import Panel

from agents.listing_agent import ListingAgent
from agents.pricing_agent import PricingAgent
from agents.order_agent import OrderAgent
from agents.messaging_agent import MessagingAgent
from agents.analytics_agent import AnalyticsAgent
from config.settings import SCHEDULE

console = Console()


def run_agent(agent_cls):
    agent = agent_cls()
    try:
        result = agent.run()
        console.print(Panel(str(result), title=f"✅ {agent.name}", border_style="green"))
    except Exception as e:
        console.print(Panel(str(e), title=f"❌ {agent.name} ERROR", border_style="red"))


class Orchestrator:
    def __init__(self):
        self.scheduler = BlockingScheduler()

    def register_agents(self):
        self.scheduler.add_job(
            lambda: run_agent(ListingAgent),
            IntervalTrigger(minutes=SCHEDULE["listing"]),
            id="listing",
            name="Listing Agent",
        )
        self.scheduler.add_job(
            lambda: run_agent(PricingAgent),
            IntervalTrigger(minutes=SCHEDULE["pricing"]),
            id="pricing",
            name="Pricing Agent",
        )
        self.scheduler.add_job(
            lambda: run_agent(OrderAgent),
            IntervalTrigger(minutes=SCHEDULE["orders"]),
            id="orders",
            name="Order Agent",
        )
        self.scheduler.add_job(
            lambda: run_agent(MessagingAgent),
            IntervalTrigger(minutes=SCHEDULE["messaging"]),
            id="messaging",
            name="Messaging Agent",
        )
        self.scheduler.add_job(
            lambda: run_agent(AnalyticsAgent),
            IntervalTrigger(minutes=SCHEDULE["analytics"]),
            id="analytics",
            name="Analytics Agent",
        )

    def start(self):
        self.register_agents()
        console.print(Panel(
            "[bold green]Marketplace Agents started![/bold green]\n"
            f"Running {len(self.scheduler.get_jobs())} agents on schedule.",
            title="🤖 Orchestrator"
        ))
        try:
            self.scheduler.start()
        except KeyboardInterrupt:
            console.print("\n[yellow]Shutting down...[/yellow]")
            self.scheduler.shutdown()

    def run_all_now(self):
        """Run every agent once immediately (useful for testing)."""
        for cls in [ListingAgent, PricingAgent, OrderAgent, MessagingAgent, AnalyticsAgent]:
            run_agent(cls)
