"""
agents/order_agent.py
---------------------
Monitors new orders across all platforms and forwards paid ones to PrinterDashBoard.

Cost optimization:
  - All flagged orders triaged in ONE batched LLM call instead of one per order.
  - No orders needing attention → 0 LLM calls.
"""

import json
import os

from clients.dashboard_client import DashboardClient, DashboardError
from core.base_agent import BaseAgent
from core.llm import ask_json
from models.product import Platform, Order
from utils.failed_orders import append_failed_order, retry_failed_orders


class OrderAgent(BaseAgent):
    name = "OrderAgent"

    def run(self) -> dict:
        self.log("Checking orders across all platforms...")

        dashboard = DashboardClient(
            base_url=os.environ["DASHBOARD_API_URL"],
            api_key=os.environ["DASHBOARD_API_KEY"],
        )

        try:
            sku_map = dashboard.get_sku_map()
            self.log(f"Loaded {len(sku_map)} SKU(s) from dashboard.")
        except DashboardError as exc:
            self.warn(f"Could not load SKU map ({exc}). Orders won't be forwarded this run.")
            sku_map = {}

        if sku_map:
            retry_failed_orders(dashboard)

        all_orders: list[Order] = []
        for platform in [Platform.MERCADOLIVRE, Platform.TIKTOKSHOP, Platform.SHOPEE]:
            orders = self._fetch_orders(platform)
            all_orders.extend(orders)
            self.log(f"[{platform.value}] {len(orders)} order(s) fetched.")

        paid_orders = [o for o in all_orders if o.status == "paid"]
        forwarded: list[dict] = []
        for order in paid_orders:
            self._forward_to_dashboard(order, dashboard, sku_map, forwarded)

        flagged = [o for o in all_orders if self._needs_attention(o)]

        if not flagged:
            self.log("No orders need attention.")
            return {"total": len(all_orders), "forwarded": len(forwarded), "flagged": []}

        notes = self._triage_batch(flagged)
        results = []
        for order, note in zip(flagged, notes):
            self.warn(f"Order {order.order_id} → {note}")
            results.append({"order_id": order.order_id, "platform": order.platform, "note": note})

        self.log(f"Done. {len(all_orders)} orders checked, {len(forwarded)} forwarded, {len(results)} flagged.")
        return {"total": len(all_orders), "forwarded": len(forwarded), "flagged": results}

    def _forward_to_dashboard(
        self,
        order: Order,
        dashboard: DashboardClient,
        sku_map: dict,
        forwarded: list[dict],
    ) -> None:
        platform = order.platform.value
        sku = order.product_id

        if not sku_map:
            self.warn(f"Skipping forward for {platform} #{order.order_id}: SKU map unavailable.")
            return

        if sku not in sku_map:
            error_msg = f"SKU '{sku}' not found in dashboard product catalog"
            self.warn(f"{error_msg} — order {platform} #{order.order_id} added to failed_orders.json")
            append_failed_order(
                platform=platform,
                order_id=order.order_id,
                sku=sku,
                quantity=order.quantity,
                error=error_msg,
                buyer_name=order.buyer_name,
            )
            return

        try:
            job_ids = dashboard.forward_order(
                platform=platform,
                order_id=order.order_id,
                sku=sku,
                quantity=order.quantity,
                buyer_name=order.buyer_name,
            )
            self.log(f"Forwarded {platform} #{order.order_id} (SKU {sku}) → jobs {job_ids}")
            forwarded.append({"order_id": order.order_id, "platform": platform, "job_ids": job_ids})
        except DashboardError as exc:
            self.warn(f"ERROR forwarding {platform} #{order.order_id}: {exc} — added to failed_orders.json")
            append_failed_order(
                platform=platform,
                order_id=order.order_id,
                sku=sku,
                quantity=order.quantity,
                error=str(exc),
                buyer_name=order.buyer_name,
            )

    def _fetch_orders(self, platform: Platform) -> list[Order]:
        """Stub — replace with real marketplace API calls per platform."""
        return []

    def _needs_attention(self, order: Order) -> bool:
        return order.status == "paid" or bool(order.buyer_message)

    def _triage_batch(self, orders: list[Order]) -> list[str]:
        """One LLM call → one-sentence action note per order."""
        order_list = "\n".join(
            f"{i+1}. Order {o.order_id} [{o.platform}] status={o.status} "
            f"product={o.product_id} qty={o.quantity} msg={repr(o.buyer_message or 'none')}"
            for i, o in enumerate(orders)
        )
        prompt = f"""
You help a 3D printing store owner manage orders.
For each order, write ONE short sentence with the next action the seller should take.
Return ONLY a JSON array of strings in the same order. No markdown.

Orders:
{order_list}
"""
        raw = ask_json(prompt, max_tokens=300)
        try:
            clean = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            notes = json.loads(clean)
            if isinstance(notes, list) and len(notes) == len(orders):
                return notes
        except Exception:
            pass
        return [f"Review order {o.order_id} manually." for o in orders]
