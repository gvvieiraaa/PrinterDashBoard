"""
marketplaces/shopee/client.py
------------------------------
Shopee Open Platform API client.
Docs: https://open.shopee.com/developer-guide/9
Auth: partner_id + HMAC-SHA256 signature on each request.
"""

import hashlib
import hmac
import time
import httpx
from config.settings import (
    SHOPEE_PARTNER_ID, SHOPEE_PARTNER_KEY,
    SHOPEE_ACCESS_TOKEN, SHOPEE_SHOP_ID
)

BASE_URL = "https://partner.shopeemobile.com"   # use sandbox: https://partner.test-stable.shopeemobile.com


class ShopeeClient:
    def __init__(self):
        self.partner_id = int(SHOPEE_PARTNER_ID) if SHOPEE_PARTNER_ID else 0
        self.partner_key = SHOPEE_PARTNER_KEY
        self.access_token = SHOPEE_ACCESS_TOKEN
        self.shop_id = int(SHOPEE_SHOP_ID) if SHOPEE_SHOP_ID else 0

    def _sign(self, path: str, timestamp: int) -> str:
        base_string = f"{self.partner_id}{path}{timestamp}{self.access_token}{self.shop_id}"
        return hmac.new(
            self.partner_key.encode(),
            base_string.encode(),
            hashlib.sha256
        ).hexdigest()

    def _params(self, path: str) -> dict:
        ts = int(time.time())
        return {
            "partner_id": self.partner_id,
            "timestamp": ts,
            "access_token": self.access_token,
            "shop_id": self.shop_id,
            "sign": self._sign(path, ts),
        }

    def _get(self, path: str, extra: dict = None) -> dict:
        params = self._params(path)
        if extra:
            params.update(extra)
        r = httpx.get(f"{BASE_URL}{path}", params=params)
        r.raise_for_status()
        return r.json()

    def _post(self, path: str, body: dict) -> dict:
        params = self._params(path)
        r = httpx.post(f"{BASE_URL}{path}", params=params, json=body)
        r.raise_for_status()
        return r.json()

    # ── Products ──────────────────────────────────────────────────────────────

    def get_item_list(self, offset: int = 0, page_size: int = 20) -> dict:
        return self._get("/api/v2/product/get_item_list", {
            "offset": offset,
            "page_size": page_size,
            "item_status": "NORMAL",
        })

    def get_item_detail(self, item_id: int) -> dict:
        return self._get("/api/v2/product/get_item_detail", {"item_id": item_id})

    def add_item(self, payload: dict) -> dict:
        """Create a new listing. See Shopee docs for full payload schema."""
        return self._post("/api/v2/product/add_item", payload)

    def update_item(self, payload: dict) -> dict:
        return self._post("/api/v2/product/update_item", payload)

    def update_price(self, item_id: int, model_id: int, price: float) -> dict:
        return self._post("/api/v2/product/update_price", {
            "item_id": item_id,
            "price_list": [{"model_id": model_id, "original_price": price}]
        })

    def update_stock(self, item_id: int, model_id: int, stock: int) -> dict:
        return self._post("/api/v2/product/update_stock", {
            "item_id": item_id,
            "stock_list": [{"model_id": model_id, "seller_stock": [{"stock": stock}]}]
        })

    # ── Orders ────────────────────────────────────────────────────────────────

    def get_order_list(self, time_from: int = None, time_to: int = None) -> dict:
        now = int(time.time())
        return self._get("/api/v2/order/get_order_list", {
            "time_range_field": "create_time",
            "time_from": time_from or now - 86400,
            "time_to": time_to or now,
            "page_size": 50,
            "order_status": "READY_TO_SHIP",
        })

    # ── Messages ──────────────────────────────────────────────────────────────

    def get_message_list(self, conversation_id: str) -> dict:
        return self._get("/api/v2/sellerchat/get_message", {"conversation_id": conversation_id})

    def send_message(self, to_id: int, message: str) -> dict:
        return self._post("/api/v2/sellerchat/send_message", {
            "to_id": to_id,
            "message_type": "text",
            "content": {"text": message},
        })
