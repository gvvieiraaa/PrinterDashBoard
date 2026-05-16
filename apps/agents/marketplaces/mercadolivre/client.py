"""
marketplaces/mercadolivre/client.py
-------------------------------------
MercadoLivre API client.
Docs: https://developers.mercadolivre.com.br/pt_br/api-docs-pt-br
"""

import httpx
from config.settings import ML_ACCESS_TOKEN, ML_SELLER_ID, ML_SITE_ID

BASE_URL = "https://api.mercadolibre.com"


class MercadoLivreClient:
    def __init__(self):
        self.headers = {
            "Authorization": f"Bearer {ML_ACCESS_TOKEN}",
            "Content-Type": "application/json",
        }

    def _get(self, path: str, params: dict = None) -> dict:
        r = httpx.get(f"{BASE_URL}{path}", headers=self.headers, params=params)
        r.raise_for_status()
        return r.json()

    def _post(self, path: str, body: dict) -> dict:
        r = httpx.post(f"{BASE_URL}{path}", headers=self.headers, json=body)
        r.raise_for_status()
        return r.json()

    def _put(self, path: str, body: dict) -> dict:
        r = httpx.put(f"{BASE_URL}{path}", headers=self.headers, json=body)
        r.raise_for_status()
        return r.json()

    # ── Products ──────────────────────────────────────────────────────────────

    def get_my_listings(self) -> list[dict]:
        """Returns all your active/paused listings."""
        data = self._get(f"/users/{ML_SELLER_ID}/items/search", params={"status": "active"})
        item_ids = data.get("results", [])
        if not item_ids:
            return []
        items_str = ",".join(item_ids)
        return self._get(f"/items", params={"ids": items_str}).get("body", [])

    def create_listing(self, payload: dict) -> dict:
        """
        Create a new product listing.
        payload example:
        {
            "title": "Vaso Impresso 3D",
            "category_id": "MLB1276",
            "price": 49.90,
            "currency_id": "BRL",
            "available_quantity": 10,
            "listing_type_id": "gold_special",
            "condition": "new",
            "description": { "plain_text": "..." },
            "pictures": [{ "source": "https://..." }]
        }
        """
        return self._post("/items", payload)

    def update_listing(self, item_id: str, payload: dict) -> dict:
        """Update price, stock, description of an existing listing."""
        return self._put(f"/items/{item_id}", payload)

    def update_price(self, item_id: str, new_price: float) -> dict:
        return self.update_listing(item_id, {"price": new_price})

    def update_stock(self, item_id: str, quantity: int) -> dict:
        return self.update_listing(item_id, {"available_quantity": quantity})

    # ── Orders ────────────────────────────────────────────────────────────────

    def get_recent_orders(self) -> list[dict]:
        """Returns orders from the last 30 days."""
        data = self._get(
            f"/orders/search",
            params={"seller": ML_SELLER_ID, "sort": "date_desc"}
        )
        return data.get("results", [])

    # ── Messages ──────────────────────────────────────────────────────────────

    def get_unanswered_questions(self) -> list[dict]:
        data = self._get(f"/questions/search", params={"seller_id": ML_SELLER_ID, "status": "unanswered"})
        return data.get("questions", [])

    def answer_question(self, question_id: str, text: str) -> dict:
        return self._post(f"/answers", {"question_id": question_id, "text": text})
