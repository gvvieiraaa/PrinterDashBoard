"""
agents/listing_agent.py
-----------------------
Syncs product listings across all 3 platforms.

Cost optimizations:
  1. Cache  — skips LLM entirely if the product hasn't changed since last run.
              A hash of (name + description + tags + material) is stored in
              data/listing_cache.json. Only new/edited products hit Claude.
  2. Batch  — generates all 3 platform descriptions in ONE LLM call per product
              instead of 3 separate calls.

Typical day with no catalog edits → 0 LLM calls from this agent.
"""

import json
import hashlib
from core.base_agent import BaseAgent
from core.llm import ask
from config.settings import CATALOG_PATH, LISTING_CACHE_ENABLED, LISTING_CACHE_PATH
from models.product import Product, Platform


def _product_hash(product: Product) -> str:
    key = f"{product.name}|{product.description}|{','.join(product.tags)}|{product.material}|{product.dimensions_mm}"
    return hashlib.md5(key.encode()).hexdigest()


def _load_cache() -> dict:
    try:
        with open(LISTING_CACHE_PATH) as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def _save_cache(cache: dict):
    with open(LISTING_CACHE_PATH, "w") as f:
        json.dump(cache, f, indent=2, ensure_ascii=False)


class ListingAgent(BaseAgent):
    name = "ListingAgent"

    def run(self) -> dict:
        self.log("Starting listing sync...")
        with open(CATALOG_PATH) as f:
            raw = json.load(f)

        products = [Product(**p) for p in raw]
        cache = _load_cache() if LISTING_CACHE_ENABLED else {}
        results = []
        skipped = 0

        for product in products:
            current_hash = _product_hash(product)
            cached = cache.get(product.id, {})

            if LISTING_CACHE_ENABLED and cached.get("hash") == current_hash:
                self.log(f"[cache hit] {product.name} — no LLM call needed")
                skipped += 1
                results.append({"product": product.id, "action": "skipped (no changes)"})
                continue

            # One LLM call → 3 descriptions
            descriptions = self._generate_descriptions_batch(product)
            cache[product.id] = {"hash": current_hash, "descriptions": descriptions}

            for platform in [Platform.MERCADOLIVRE, Platform.TIKTOKSHOP, Platform.SHOPEE]:
                listing = product.listings.get(platform)
                action = "update" if (listing and listing.listing_id) else "create"
                self.log(f"[{platform}] {action.upper()} — {product.name}")
                # TODO: call marketplace client here

            results.append({"product": product.id, "action": "synced", "descriptions": descriptions})

        if LISTING_CACHE_ENABLED:
            _save_cache(cache)

        self.log(f"Done. {len(results) - skipped} synced, {skipped} skipped (cached).")
        return {"synced": results, "skipped": skipped}

    def _generate_descriptions_batch(self, product: Product) -> dict:
        """One LLM call returns descriptions for all 3 platforms as JSON."""
        prompt = f"""
You write product listings for a Brazilian 3D printed products store.

Product: {product.name}
Description: {product.description}
Material: {product.material}
Dimensions: {product.dimensions_mm or 'not specified'}
Tags: {', '.join(product.tags)}

Write ONE description per platform. All in Brazilian Portuguese. Max 150 words each.
Return ONLY valid JSON, no markdown fences:

{{
  "mercadolivre": "<professional and trust-building>",
  "tiktokshop":   "<short, energetic, trendy, 3 relevant emojis>",
  "shopee":       "<detailed, feature-focused, value-driven>"
}}
"""
        raw = ask(prompt, max_tokens=700)
        try:
            clean = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            return json.loads(clean)
        except Exception:
            self.warn("JSON parse failed — using raw text for all platforms")
            return {"mercadolivre": raw, "tiktokshop": raw, "shopee": raw}
