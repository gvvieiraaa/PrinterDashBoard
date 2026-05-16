"""
utils/failed_orders.py
-----------------------
Dead-letter queue for orders that couldn't be forwarded to the dashboard.
Persisted in data/failed_orders.json; retried on the next Order Agent run.
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Optional, TYPE_CHECKING

if TYPE_CHECKING:
    from clients.dashboard_client import DashboardClient

FAILED_ORDERS_PATH = "data/failed_orders.json"


def _load() -> list[dict]:
    if not os.path.exists(FAILED_ORDERS_PATH):
        return []
    with open(FAILED_ORDERS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def _save(orders: list[dict]) -> None:
    os.makedirs("data", exist_ok=True)
    with open(FAILED_ORDERS_PATH, "w", encoding="utf-8") as f:
        json.dump(orders, f, indent=2, default=str)


def append_failed_order(
    *,
    platform: str,
    order_id: str,
    sku: str,
    quantity: int,
    error: str,
    buyer_name: Optional[str] = None,
) -> None:
    """Append a failed order. Skips silently if the order_id is already in the file."""
    orders = _load()
    for existing in orders:
        if existing["platform"] == platform and existing["order_id"] == order_id:
            return
    orders.append(
        {
            "platform": platform,
            "order_id": order_id,
            "sku": sku,
            "quantity": quantity,
            "buyer_name": buyer_name,
            "error": error,
            "failed_at": datetime.now(timezone.utc).isoformat(),
            "retries": 0,
        }
    )
    _save(orders)


def retry_failed_orders(client: "DashboardClient") -> None:
    """
    Attempt to re-forward all entries in failed_orders.json.
    Successfully forwarded entries are removed. Failed entries increment retries.
    """
    orders = _load()
    if not orders:
        return

    remaining: list[dict] = []
    for order in orders:
        try:
            job_ids = client.forward_order(
                platform=order["platform"],
                order_id=order["order_id"],
                sku=order["sku"],
                quantity=order["quantity"],
                buyer_name=order.get("buyer_name"),
            )
            print(
                f"[failed_orders] Retry OK: {order['platform']} #{order['order_id']} "
                f"→ jobs {job_ids}"
            )
        except Exception as exc:  # noqa: BLE001
            order["retries"] = order.get("retries", 0) + 1
            order["last_retry_error"] = str(exc)
            remaining.append(order)
            print(
                f"[failed_orders] Retry FAIL ({order['retries']}): "
                f"{order['platform']} #{order['order_id']}: {exc}"
            )

    _save(remaining)
