"""
clients/dashboard_client.py
----------------------------
HTTP client for the PrinterDashBoard marketplace API.
"""

from __future__ import annotations

from typing import Optional

import httpx


class DashboardError(Exception):
    def __init__(self, status_code: int, message: str) -> None:
        self.status_code = status_code
        self.message = message
        super().__init__(f"Dashboard API error {status_code}: {message}")


class DashboardClient:
    """HTTP client for the PrinterDashBoard marketplace API."""

    def __init__(self, base_url: str, api_key: str) -> None:
        self._base = base_url.rstrip("/")
        self._headers = {
            "x-api-key": api_key,
            "Content-Type": "application/json",
        }

    def get_sku_map(self) -> dict[str, dict]:
        """
        Returns {sku: {fileAssetId, productName, requiredMaterial}} for all
        active products that have a SKU set in the dashboard.
        Call once per Order Agent run and hold in memory.
        """
        response = httpx.get(
            f"{self._base}/api/marketplace/sku-map",
            headers=self._headers,
            timeout=10.0,
        )
        if response.status_code != 200:
            raise DashboardError(response.status_code, response.text)
        data = response.json()
        if not data.get("success"):
            raise DashboardError(response.status_code, str(data.get("error")))
        return data["data"]

    def forward_order(
        self,
        platform: str,
        order_id: str,
        sku: str,
        quantity: int,
        buyer_name: Optional[str] = None,
    ) -> list[str]:
        """
        Creates print jobs for a paid order (one job per unit).
        Returns list of dashboard job IDs.
        Safe to call twice — idempotent by (platform, order_id).
        """
        payload: dict = {
            "platform": platform,
            "orderId": order_id,
            "sku": sku,
            "quantity": quantity,
        }
        if buyer_name:
            payload["buyerName"] = buyer_name

        response = httpx.post(
            f"{self._base}/api/marketplace/orders",
            headers=self._headers,
            json=payload,
            timeout=15.0,
        )
        if response.status_code != 200:
            raise DashboardError(response.status_code, response.text)
        data = response.json()
        if not data.get("success"):
            raise DashboardError(response.status_code, str(data.get("error")))
        return data["data"]["jobIds"]
