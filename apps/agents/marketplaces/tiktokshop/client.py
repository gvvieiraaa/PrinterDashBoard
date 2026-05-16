"""
marketplaces/tiktokshop/client.py
----------------------------------
TikTok Shop API client.
Docs: https://partner.tiktokshop.com/docv2/page/64f199f0f5911f02f37b2c57
Auth: HMAC-SHA256 signed requests.
"""

import hashlib
import hmac
import time
import httpx
from config.settings import TIKTOK_APP_KEY, TIKTOK_APP_SECRET, TIKTOK_ACCESS_TOKEN, TIKTOK_SHOP_ID

BASE_URL = "https://open-api.tiktokglobalshop.com"


class TikTokShopClient:
    def __init__(self):
        self.app_key = TIKTOK_APP_KEY
        self.app_secret = TIKTOK_APP_SECRET
        self.access_token = TIKTOK_ACCESS_TOKEN
        self.shop_id = TIKTOK_SHOP_ID

    def _sign(self, path: str, params: dict) -> str:
        """Generate HMAC-SHA256 signature required by TikTok Shop API."""
        timestamp = str(int(time.time()))
        params_sorted = "&".join(f"{k}={v}" for k, v in sorted(params.items()))
        sign_string = f"{self.app_secret}{path}{params_sorted}{timestamp}{self.app_secret}"
        return hmac.new(
            self.app_secret.encode(),
            sign_string.encode(),
            hashlib.sha256
        ).hexdigest()

    def _get(self, path: str, params: dict = None) -> dict:
        params = params or {}
        params.update({
            "app_key": self.app_key,
            "access_token": self.access_token,
            "shop_id": self.shop_id,
            "timestamp": int(time.time()),
        })
        params["sign"] = self._sign(path, params)
        r = httpx.get(f"{BASE_URL}{path}", params=params)
        r.raise_for_status()
        return r.json()

    def _post(self, path: str, body: dict, params: dict = None) -> dict:
        params = params or {}
        params.update({
            "app_key": self.app_key,
            "access_token": self.access_token,
            "shop_id": self.shop_id,
            "timestamp": int(time.time()),
        })
        params["sign"] = self._sign(path, params)
        r = httpx.post(f"{BASE_URL}{path}", params=params, json=body)
        r.raise_for_status()
        return r.json()

    # ── Products ──────────────────────────────────────────────────────────────

    def get_products(self, page_size: int = 20) -> list[dict]:
        data = self._get("/api/products/search", {"page_size": page_size})
        return data.get("data", {}).get("products", [])

    def create_product(self, payload: dict) -> dict:
        """
        payload includes: title, description, category_id, brand_id,
        images, skus (price + stock), package_weight, package_dimensions
        """
        return self._post("/api/products", payload)

    def update_product(self, product_id: str, payload: dict) -> dict:
        return self._post(f"/api/products/{product_id}", payload)

    def update_price_and_stock(self, product_id: str, sku_id: str, price: float, stock: int) -> dict:
        payload = {
            "product_id": product_id,
            "skus": [{"id": sku_id, "price": {"amount": str(price), "currency": "BRL"}, "stock_infos": [{"available_stock": stock}]}]
        }
        return self._post(f"/api/products/{product_id}/prices_stocks", payload)

    # ── Orders ────────────────────────────────────────────────────────────────

    def get_orders(self, status: str = "AWAITING_SHIPMENT") -> list[dict]:
        data = self._post("/api/orders/search", {"order_status": status})
        return data.get("data", {}).get("order_list", [])

    # ── Messages ──────────────────────────────────────────────────────────────

    def get_conversations(self) -> list[dict]:
        data = self._get("/api/im/conversations")
        return data.get("data", {}).get("conversation_list", [])
