"""
agents/pricing_agent.py
-----------------------
Monitors competitor prices and applies repricing.

Cost optimization:
  - Pure rule-based logic handles 90%+ of decisions with zero LLM calls.
  - Claude is only called for genuinely ambiguous cases (competitor exactly
    at our floor, or prices that would violate multiple rules simultaneously).
  - On a typical day with 5 SKUs: 0–2 LLM calls instead of 5.
"""

import json
from core.base_agent import BaseAgent
from core.llm import ask_json
from config.settings import CATALOG_PATH, PRICING
from models.product import Product, Platform


class PricingAgent(BaseAgent):
    name = "PricingAgent"

    def run(self) -> dict:
        self.log("Starting pricing analysis...")
        with open(CATALOG_PATH) as f:
            raw = json.load(f)

        products = [Product(**p) for p in raw]
        decisions = []
        llm_calls = 0

        for product in products:
            competitor_prices = self._fetch_competitor_prices(product)
            decision, used_llm = self._decide_price(product, competitor_prices)
            if used_llm:
                llm_calls += 1
            decisions.append(decision)
            self.log(
                f"{product.name} | R${product.base_price_brl:.2f} → R${decision['suggested_price']:.2f}"
                f" | {decision['action']} | {'🤖 LLM' if used_llm else '⚡ rule'}"
            )

        self.log(f"Done. LLM calls used: {llm_calls}/{len(products)}")
        return {"pricing_decisions": decisions, "llm_calls": llm_calls}

    def _fetch_competitor_prices(self, product: Product) -> dict:
        """Stub — replace with real API calls per platform."""
        return {
            Platform.MERCADOLIVRE: [product.base_price_brl * 0.95, product.base_price_brl * 1.1],
            Platform.TIKTOKSHOP:   [product.base_price_brl * 0.90, product.base_price_brl * 1.05],
            Platform.SHOPEE:       [product.base_price_brl * 1.00, product.base_price_brl * 1.15],
        }

    def _decide_price(self, product: Product, competitor_prices: dict) -> tuple[dict, bool]:
        """
        Returns (decision_dict, used_llm).
        Rule engine handles clear cases; Claude only handles ambiguous ones.
        """
        all_prices = [p for prices in competitor_prices.values() for p in prices]
        lowest_competitor = min(all_prices) if all_prices else product.base_price_brl
        min_floor  = product.cost_brl * (1 + PRICING["min_margin_percent"] / 100)
        max_cut    = product.base_price_brl * (1 - PRICING["max_discount_percent"] / 100)
        target     = round(lowest_competitor * (1 - PRICING["competitor_beat_by"]), 2)

        base = {"product_id": product.id, "current_price": product.base_price_brl}

        # ── Rule 1: we're already cheapest, nothing to do ────────────────────
        if product.base_price_brl <= lowest_competitor * (1 - PRICING["competitor_beat_by"]):
            return {**base, "suggested_price": product.base_price_brl,
                    "action": "keep", "reasoning": "Already beating competitors."}, False

        # ── Rule 2: target is safely above both floors → reprice ─────────────
        if target >= min_floor and target >= max_cut:
            return {**base, "suggested_price": target,
                    "action": "update", "reasoning": f"Undercut lowest competitor by {PRICING['competitor_beat_by']*100:.0f}%."}, False

        # ── Rule 3: target below max discount but still above margin floor ───
        if target < max_cut and target >= min_floor:
            safe_price = round(max(max_cut, min_floor), 2)
            return {**base, "suggested_price": safe_price,
                    "action": "update", "reasoning": "Repriced to max allowed discount while keeping margin."}, False

        # ── Rule 4: target would breach margin floor → hold ──────────────────
        if target < min_floor and lowest_competitor > min_floor * 1.05:
            return {**base, "suggested_price": product.base_price_brl,
                    "action": "keep", "reasoning": "Cannot match competitor without breaching margin floor."}, False

        # ── Ambiguous: ask Claude ─────────────────────────────────────────────
        return self._llm_decide(product, lowest_competitor, min_floor, max_cut, base), True

    def _llm_decide(self, product, lowest_competitor, min_floor, max_cut, base) -> dict:
        prompt = f"""
Pricing decision needed for a 3D printing store product.

Product: {product.name}
Current price: R${product.base_price_brl:.2f}
Production cost: R${product.cost_brl:.2f}
Lowest competitor price: R${lowest_competitor:.2f}
Margin floor (min price): R${min_floor:.2f}
Max allowed price (max {PRICING['max_discount_percent']}% cut): R${max_cut:.2f}

These constraints conflict. Decide the best price and explain in one sentence.
Return ONLY valid JSON:
{{"suggested_price": <number>, "action": "update"|"keep", "reasoning": "<one sentence>"}}
"""
        raw = ask_json(prompt, max_tokens=150)
        try:
            result = json.loads(raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip())
        except Exception:
            result = {"suggested_price": product.base_price_brl, "action": "keep", "reasoning": "Parse error — keeping current price."}
        return {**base, **result}
