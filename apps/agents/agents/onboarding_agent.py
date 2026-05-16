"""
agents/onboarding_agent.py
--------------------------
On-demand agent that walks you through adding a new product to all marketplaces.

Flow:
  Phase 1 — LOCATE   : Asks you questions about the product (name, cost, specs, images).
  Phase 2 — PREPARE  : Generates SKU, descriptions for all 3 platforms, pricing proposal.
                        Saves a draft to data/drafts/<SKU>.json for your review.
  Phase 3 — APPROVE  : Shows you the full draft in the terminal. You type YES to confirm.
  Phase 4 — PUBLISH  : Calls each marketplace client to create the listing.
                        Updates products.json with the new entry.

Run:
    python main.py --agent onboarding
"""

import json
import re
import os
from datetime import datetime, timezone
from pathlib import Path

from core.base_agent import BaseAgent
from core.llm import ask, ask_json
from config.settings import CATALOG_PATH, LISTING_CACHE_PATH
from models.product import Product, Platform, PlatformListing, ListingStatus

DRAFTS_DIR = Path("data/drafts")
DRAFTS_DIR.mkdir(parents=True, exist_ok=True)


# ── Helpers ───────────────────────────────────────────────────────────────────

def _prompt(label: str, default: str = "") -> str:
    """Read a line from stdin with an optional default."""
    suffix = f" [{default}]" if default else ""
    val = input(f"  {label}{suffix}: ").strip()
    return val if val else default


def _confirm(question: str) -> bool:
    ans = input(f"\n  {question} [yes/no]: ").strip().lower()
    return ans in ("yes", "y", "sim", "s")


def _generate_sku(name: str, existing_skus: list[str]) -> str:
    """
    Derive a short slug from the product name and append a numeric suffix
    to avoid collisions.  e.g. 'Vaso Geométrico 3D' → 'VASO-GEO-01'
    """
    words = re.sub(r"[^a-zA-Z\s]", "", name).upper().split()
    if len(words) >= 2:
        slug = f"{words[0][:4]}-{words[1][:3]}"
    else:
        slug = words[0][:7] if words else "PROD"

    n = 1
    while True:
        sku = f"{slug}-{n:02d}"
        if sku not in existing_skus:
            return sku
        n += 1


def _load_catalog() -> list[dict]:
    try:
        with open(CATALOG_PATH) as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def _save_catalog(data: list[dict]):
    with open(CATALOG_PATH, "w") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


# ── Agent ─────────────────────────────────────────────────────────────────────

class OnboardingAgent(BaseAgent):
    name = "OnboardingAgent"

    def run(self) -> dict:
        print("\n" + "═" * 60)
        print("  🤖  Product Onboarding Agent")
        print("  Adds a new product to MercadoLivre, TikTok Shop & Shopee")
        print("═" * 60 + "\n")

        # ── Phase 1: LOCATE ───────────────────────────────────────────────────
        print("📦  Phase 1 — Product info\n")
        info = self._locate()

        # ── Phase 2: PREPARE ──────────────────────────────────────────────────
        print("\n⚙️   Phase 2 — Preparing SKU & listings...\n")
        draft = self._prepare(info)
        draft_path = DRAFTS_DIR / f"{draft['id']}.json"
        with open(draft_path, "w") as f:
            json.dump(draft, f, indent=2, ensure_ascii=False)
        self.log(f"Draft saved → {draft_path}")

        # ── Phase 3: APPROVE ─────────────────────────────────────────────────
        print("\n" + "─" * 60)
        print("📋  Phase 3 — Review & approval\n")
        self._display_draft(draft)

        if not _confirm("Does everything look good? Publish this product?"):
            print("\n  ❌  Cancelled. Draft kept at:", draft_path)
            print("     Edit it and re-run with: python main.py --agent onboarding --draft", draft["id"])
            return {"status": "cancelled", "draft": str(draft_path)}

        # ── Phase 4: PUBLISH ──────────────────────────────────────────────────
        print("\n🚀  Phase 4 — Publishing...\n")
        results = self._publish(draft)

        # Add to catalog
        catalog = _load_catalog()
        catalog.append(draft)
        _save_catalog(catalog)
        self.log(f"Added to catalog: {draft['id']}")

        print("\n✅  Done! Product published.")
        for r in results:
            status = "✓" if r["success"] else "✗"
            print(f"  {status} {r['platform']}: {r.get('listing_id', r.get('error', ''))}")

        return {"status": "published", "product_id": draft["id"], "results": results}

    # ── Phase 1 ───────────────────────────────────────────────────────────────

    def _locate(self) -> dict:
        """Interactive Q&A to gather product details from the user."""
        print("  Answer the questions below. Press Enter to skip optional fields.\n")

        name        = _prompt("Product name (required)")
        while not name:
            print("  ⚠  Name is required.")
            name = _prompt("Product name")

        description = _prompt("Short description (1–2 sentences)")
        material    = _prompt("Material", default="PLA")
        dimensions  = _prompt("Dimensions in mm (e.g. 120x80x50) [optional]")
        weight      = _prompt("Weight in grams [optional]")
        print_time  = _prompt("Estimated print time in hours [optional]")
        cost_raw    = _prompt("Your production cost in R$ (required)")
        while not cost_raw:
            cost_raw = _prompt("Production cost in R$")
        price_raw   = _prompt("Desired selling price in R$ (we'll suggest one if blank)")
        tags_raw    = _prompt("Tags / keywords, comma-separated [optional]")
        images_raw  = _prompt("Image paths or URLs, comma-separated [optional]")

        return {
            "name":        name,
            "description": description,
            "material":    material,
            "dimensions":  dimensions or None,
            "weight":      float(weight) if weight else None,
            "print_time":  float(print_time) if print_time else None,
            "cost_brl":    float(cost_raw.replace(",", ".")),
            "price_hint":  float(price_raw.replace(",", ".")) if price_raw else None,
            "tags":        [t.strip() for t in tags_raw.split(",")] if tags_raw else [],
            "images":      [i.strip() for i in images_raw.split(",")] if images_raw else [],
        }

    # ── Phase 2 ───────────────────────────────────────────────────────────────

    def _prepare(self, info: dict) -> dict:
        """Call Claude once to generate all listing content + pricing suggestion."""
        catalog = _load_catalog()
        existing_skus = [p["id"] for p in catalog]
        sku = _generate_sku(info["name"], existing_skus)
        self.log(f"Generated SKU: {sku}")

        # Suggest price if user didn't provide one
        if info["price_hint"]:
            suggested_price = info["price_hint"]
            pricing_reasoning = "Price set by user."
        else:
            suggested_price, pricing_reasoning = self._suggest_price(info)
            self.log(f"Price suggestion: R${suggested_price:.2f}")

        # Generate all 3 descriptions in one call
        descriptions = self._generate_descriptions(info)
        self.log("Descriptions generated for all platforms.")

        return {
            "id":               sku,
            "name":             info["name"],
            "description":      info["description"],
            "tags":             info["tags"],
            "images":           info["images"],
            "cost_brl":         info["cost_brl"],
            "base_price_brl":   suggested_price,
            "material":         info["material"],
            "print_time_hours": info["print_time"],
            "weight_grams":     info["weight"],
            "dimensions_mm":    info["dimensions"],
            "listings":         {},
            # Extra metadata for the approval screen (not in Product model)
            "_pricing_reasoning": pricing_reasoning,
            "_descriptions":      descriptions,
            "_margin_pct":        round((suggested_price - info["cost_brl"]) / suggested_price * 100, 1),
        }

    def _suggest_price(self, info: dict) -> tuple[float, str]:
        prompt = f"""
You are a pricing expert for a small Brazilian 3D printing store.

Product: {info['name']}
Material: {info['material']}
Production cost: R${info['cost_brl']:.2f}
Dimensions: {info['dimensions'] or 'unknown'}
Weight: {info['weight'] or 'unknown'} g
Print time: {info['print_time'] or 'unknown'} hours
Market: Brazil (MercadoLivre, TikTok Shop, Shopee)

Suggest a competitive retail price in BRL that achieves at least 40% margin.
Return ONLY valid JSON:
{{"price": <number>, "reasoning": "<one sentence>"}}
"""
        raw = ask_json(prompt, max_tokens=150)
        try:
            clean = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            data = json.loads(clean)
            return float(data["price"]), data.get("reasoning", "")
        except Exception:
            # Fallback: 2.5× cost
            fallback = round(info["cost_brl"] * 2.5, 2)
            return fallback, "Fallback: 2.5× production cost."

    def _generate_descriptions(self, info: dict) -> dict:
        prompt = f"""
Write product listing descriptions for a Brazilian 3D printed products store.

Product: {info['name']}
Description: {info['description']}
Material: {info['material']}
Dimensions: {info['dimensions'] or 'not specified'}
Tags: {', '.join(info['tags']) if info['tags'] else 'none'}

Write ONE description per platform. All in Brazilian Portuguese. Max 150 words each.
Return ONLY valid JSON, no markdown:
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
            return {"mercadolivre": raw, "tiktokshop": raw, "shopee": raw}

    # ── Phase 3 ───────────────────────────────────────────────────────────────

    def _display_draft(self, draft: dict):
        margin = draft.get("_margin_pct", 0)
        margin_flag = "✓" if margin >= 40 else "⚠ below 40%"
        desc = draft.get("_descriptions", {})

        print(f"  SKU          : {draft['id']}")
        print(f"  Name         : {draft['name']}")
        print(f"  Material     : {draft['material']}")
        print(f"  Dimensions   : {draft.get('dimensions_mm') or '—'}")
        print(f"  Weight       : {draft.get('weight_grams') or '—'} g")
        print(f"  Cost         : R${draft['cost_brl']:.2f}")
        print(f"  Selling price: R${draft['base_price_brl']:.2f}  (margin {margin}% {margin_flag})")
        print(f"  Pricing note : {draft.get('_pricing_reasoning', '')}")
        print(f"  Tags         : {', '.join(draft['tags']) or '—'}")
        print(f"  Images       : {', '.join(draft['images']) or '—'}")
        print()
        print("  ── Descriptions ──────────────────────────────────")
        for platform, text in desc.items():
            print(f"\n  [{platform.upper()}]")
            # Word-wrap at 60 chars
            for word_line in _wrap(text, 58):
                print(f"    {word_line}")
        print()

    # ── Phase 4 ───────────────────────────────────────────────────────────────

    def _publish(self, draft: dict) -> list[dict]:
        """
        Creates listings on each marketplace.
        Replace the TODO stubs with real client calls.
        """
        descriptions = draft.get("_descriptions", {})
        results = []

        for platform, client_key in [
            (Platform.MERCADOLIVRE, "mercadolivre"),
            (Platform.TIKTOKSHOP,   "tiktokshop"),
            (Platform.SHOPEE,       "shopee"),
        ]:
            description = descriptions.get(client_key, draft["description"])
            print(f"  → Publishing to {platform.value}...", end=" ", flush=True)

            try:
                listing_id = self._publish_to_platform(platform, draft, description)
                # Store listing metadata back in draft
                draft["listings"][platform.value] = {
                    "platform":    platform.value,
                    "listing_id":  listing_id,
                    "status":      "active",
                    "current_price": draft["base_price_brl"],
                    "stock":       10,
                    "last_synced": datetime.now(timezone.utc).isoformat(),
                }
                print("✓")
                results.append({"platform": platform.value, "success": True, "listing_id": listing_id})

            except Exception as e:
                print(f"✗ ({e})")
                results.append({"platform": platform.value, "success": False, "error": str(e)})

        return results

    def _publish_to_platform(self, platform: Platform, draft: dict, description: str) -> str:
        """
        Stub — replace with real marketplace client calls.

        MercadoLivre example:
            from marketplaces.mercadolivre.client import MercadoLivreClient
            client = MercadoLivreClient()
            resp = client.create_listing({
                "title": draft["name"],
                "category_id": "MLB1276",   # find via ML category API
                "price": draft["base_price_brl"],
                "currency_id": "BRL",
                "available_quantity": 10,
                "listing_type_id": "gold_special",
                "condition": "new",
                "description": {"plain_text": description},
            })
            return resp["id"]

        TikTok Shop example:
            from marketplaces.tiktokshop.client import TikTokShopClient
            client = TikTokShopClient()
            resp = client.create_product({...})
            return resp["data"]["product_id"]

        Shopee example:
            from marketplaces.shopee.client import ShopeeClient
            client = ShopeeClient()
            resp = client.add_item({...})
            return str(resp["response"]["item_id"])
        """
        # Simulated listing ID for now
        import random, string
        return "MOCK-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=8))


# ── Utility ───────────────────────────────────────────────────────────────────

def _wrap(text: str, width: int) -> list[str]:
    """Simple word-wrap."""
    words = text.split()
    lines, current = [], ""
    for word in words:
        if len(current) + len(word) + 1 <= width:
            current = (current + " " + word).lstrip()
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines
