"""
agents/research_agent.py
------------------------
On-demand agent that:

  1. MARKET RESEARCH  — Searches MercadoLivre, Shopee, TikTok for trending
                        3D printed products in Brazil. Identifies best-selling
                        categories, price ranges, and demand signals.

  2. OPPORTUNITY ANALYSIS — Claude analyses the market data and picks the top
                            5 product opportunities ranked by profit potential,
                            demand, and printability.

  3. MODEL SEARCH — For each opportunity, searches MakerWorld, Printables,
                    Thingiverse, and Cults3D for matching free STL/3MF models.
                    Picks the best model per product (most makes + free license).

  4. SKU PREPARATION — Claude generates a complete product sheet per opportunity:
                        SKU, pricing, descriptions for all 3 platforms, tags,
                        estimated cost, margin, print settings summary.

  5. APPROVAL REPORT — Saves a JSON report + prints a human-readable summary
                        to the terminal. You review and approve individual items.

  6. CATALOG IMPORT — Approved items are written to data/products.json,
                       ready for the ListingAgent to publish on next run
                       (or you can trigger it manually).

Run:
    python main.py --agent research
"""

import json
import time
from datetime import datetime, timezone
from pathlib import Path

from core.base_agent import BaseAgent
from core.llm import ask, ask_json
from config.settings import CATALOG_PATH
from research.market_scraper import run_market_research
from research.model_finder import find_models_for_product

REPORTS_DIR = Path("data/research")
REPORTS_DIR.mkdir(parents=True, exist_ok=True)


def _load_catalog() -> list[dict]:
    try:
        with open(CATALOG_PATH) as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def _save_catalog(data: list[dict]):
    with open(CATALOG_PATH, "w") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def _wrap(text: str, width: int = 60) -> list[str]:
    words = text.split()
    lines, cur = [], ""
    for w in words:
        if len(cur) + len(w) + 1 <= width:
            cur = (cur + " " + w).lstrip()
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def _confirm(q: str) -> bool:
    ans = input(f"\n  {q} [yes/no]: ").strip().lower()
    return ans in ("yes", "y", "sim", "s")


class ResearchAgent(BaseAgent):
    name = "ResearchAgent"

    def run(self) -> dict:
        print("\n" + "═" * 64)
        print("  🔍  Research Agent — Market Intelligence & Model Discovery")
        print("═" * 64)

        timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")

        # ── Step 1: Market Research ───────────────────────────────────────────
        print("\n📊  Step 1 — Scanning marketplace trends...\n")
        market_data = run_market_research()
        print(f"\n  Total market signals collected: {len(market_data)}")

        # ── Step 2: Opportunity Analysis ─────────────────────────────────────
        print("\n🧠  Step 2 — Analysing opportunities with Claude...\n")
        opportunities = self._analyse_opportunities(market_data)
        print(f"  Found {len(opportunities)} product opportunities\n")
        for i, opp in enumerate(opportunities, 1):
            print(f"  {i}. {opp['product_concept']}  "
                  f"(demand score: {opp['demand_score']}/10, "
                  f"est. price: R${opp['estimated_price_brl']:.0f})")

        # ── Step 3: Model Search ──────────────────────────────────────────────
        print("\n🖨️   Step 3 — Searching STL/3MF models...\n")
        for opp in opportunities:
            print(f"  [{opp['product_concept']}]")
            models = find_models_for_product(opp["search_query"], max_per_source=5)
            opp["models"] = models[:10]  # keep top 10 per opportunity
            opp["best_model"] = self._pick_best_model(models, opp)
            time.sleep(0.5)

        # ── Step 4: SKU Preparation ───────────────────────────────────────────
        print("\n📦  Step 4 — Preparing SKUs & listings...\n")
        existing_skus = [p["id"] for p in _load_catalog()]
        products = []
        for opp in opportunities:
            product = self._prepare_product(opp, existing_skus)
            existing_skus.append(product["id"])
            products.append(product)
            opp["prepared_product"] = product
            print(f"  ✓ {product['id']}  {product['name']}  R${product['base_price_brl']:.2f}  "
                  f"(margin {product['_margin_pct']}%)")

        # ── Save full report ──────────────────────────────────────────────────
        report = {
            "generated_at": timestamp,
            "market_signals": len(market_data),
            "opportunities": opportunities,
        }
        report_path = REPORTS_DIR / f"report_{timestamp}.json"
        with open(report_path, "w") as f:
            json.dump(report, f, indent=2, ensure_ascii=False, default=str)
        self.log(f"Full report saved → {report_path}")

        # ── Step 5: Approval ──────────────────────────────────────────────────
        print("\n" + "─" * 64)
        print("📋  Step 5 — Review & approval\n")
        approved = self._approval_loop(opportunities)

        if not approved:
            print("\n  Nothing approved. Report saved at:", report_path)
            return {"status": "no_approvals", "report": str(report_path)}

        # ── Step 6: Catalog Import ────────────────────────────────────────────
        print(f"\n✅  Adding {len(approved)} product(s) to catalog...\n")
        catalog = _load_catalog()
        for product in approved:
            # Strip internal metadata keys before saving
            clean = {k: v for k, v in product.items() if not k.startswith("_")}
            catalog.append(clean)
            print(f"  + {clean['id']}  {clean['name']}")
        _save_catalog(catalog)

        print(f"\n  Done! Run the listing agent to publish:")
        print(f"  python main.py --agent listing\n")

        return {
            "status":   "done",
            "approved": len(approved),
            "skus":     [p["id"] for p in approved],
            "report":   str(report_path),
        }

    # ── Step 2: Opportunity Analysis ──────────────────────────────────────────

    def _analyse_opportunities(self, market_data: list[dict]) -> list[dict]:
        """
        Feed market data to Claude. Ask it to identify the top 5 opportunities
        considering: demand signals, competition, printability, margin potential.
        Returns structured list of opportunities.
        """
        # Summarise market data to avoid huge prompt (pick top items by sold_qty)
        sorted_items = sorted(market_data, key=lambda x: x.get("sold_quantity", 0), reverse=True)
        top_items = sorted_items[:40]  # send top 40 signals

        summary = "\n".join(
            f"- [{i['platform']}] \"{i['title']}\" | "
            f"price: R${i['price']:.0f} | "
            f"sold: {i.get('sold_quantity', 0)} | "
            f"rating: {i.get('reviews', 0):.1f}"
            for i in top_items
        )

        prompt = f"""
You are a product strategist for a small Brazilian 3D printing store selling on
MercadoLivre, TikTok Shop, and Shopee.

Below are the top-selling 3D printed products currently on those platforms in Brazil.
Analyse the data and identify the 5 BEST opportunities for a new seller to enter.

Prioritise products that are:
- High demand (many sales/reviews)
- Printable at home (PLA/PETG, no complex post-processing)
- Have healthy margin potential (production cost < 40% of selling price)
- Not dominated by a single large seller
- Diverse categories (don't pick 5 similar products)

Market data:
{summary}

Return ONLY valid JSON — a list of exactly 5 objects:
[
  {{
    "product_concept":      "<clear product name in English>",
    "product_name_pt":      "<product name in Brazilian Portuguese>",
    "search_query":         "<2-4 word search query to find STL models for this>",
    "demand_score":         <1-10>,
    "competition_level":    "low"|"medium"|"high",
    "estimated_price_brl":  <number>,
    "estimated_cost_brl":   <number>,
    "material":             "PLA"|"PETG"|"TPU",
    "why":                  "<one sentence explaining the opportunity>",
    "target_category":      "<home decor|gadgets|toys|office|kitchen|other>"
  }}
]
"""
        raw = ask_json(prompt, max_tokens=1200)
        try:
            clean = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            return json.loads(clean)
        except Exception as e:
            self.warn(f"Failed to parse opportunity analysis: {e}")
            # Fallback hardcoded opportunities
            return [
                {
                    "product_concept":     "Geometric Plant Vase",
                    "product_name_pt":     "Vaso Geométrico",
                    "search_query":        "geometric vase plant",
                    "demand_score":        8,
                    "competition_level":   "medium",
                    "estimated_price_brl": 49.9,
                    "estimated_cost_brl":  12.0,
                    "material":            "PLA",
                    "why":                 "Consistent high demand across all platforms.",
                    "target_category":     "home decor",
                }
            ]

    # ── Step 3: Model Picker ──────────────────────────────────────────────────

    def _pick_best_model(self, models: list[dict], opp: dict) -> dict | None:
        """
        Rank by makes (most printed = most validated demand).
        Free models get a small bonus, but paid models are fully eligible.
        License and price are preserved in the output for your review.
        """
        if not models:
            return None

        def score(m):
            makes = m.get("makes", 0)
            free_bonus = 20 if m.get("is_free", True) else 0  # slight preference, not a hard filter
            return makes + free_bonus

        return max(models, key=score)

    # ── Step 4: SKU Preparation ───────────────────────────────────────────────

    def _prepare_product(self, opp: dict, existing_skus: list[str]) -> dict:
        """
        One Claude call per opportunity → full product sheet with SKU,
        descriptions (3 platforms), tags, print settings, pricing rationale.
        """
        best_model = opp.get("best_model") or {}

        prompt = f"""
Prepare a complete product listing package for a Brazilian 3D printing store.

Product concept: {opp['product_concept']}
Portuguese name: {opp['product_name_pt']}
Material: {opp['material']}
Target selling price: R${opp['estimated_price_brl']:.2f}
Production cost estimate: R${opp['estimated_cost_brl']:.2f}
Best model found: {best_model.get('title', 'to be sourced')} ({best_model.get('source', '')})
Model URL: {best_model.get('url', '')}
License: {best_model.get('license', 'unknown')}

Generate the full product sheet. Return ONLY valid JSON, no markdown:
{{
  "name_pt":        "<product name in Brazilian Portuguese, max 60 chars>",
  "description_pt": "<2-sentence product description in Brazilian Portuguese>",
  "tags":           ["<tag1>", "<tag2>", ...],
  "print_settings": "<brief note: layer height, infill %, supports needed>",
  "descriptions": {{
    "mercadolivre": "<150 word listing, professional tone, PT-BR>",
    "tiktokshop":   "<100 word listing, energetic, 3 emojis, PT-BR>",
    "shopee":       "<150 word listing, detailed, feature-focused, PT-BR>"
  }},
  "pricing_note":   "<one sentence justifying the price>"
}}
"""
        raw = ask_json(prompt, max_tokens=1000)
        try:
            clean = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            sheet = json.loads(clean)
        except Exception:
            sheet = {
                "name_pt":        opp["product_name_pt"],
                "description_pt": opp["why"],
                "tags":           [opp["target_category"]],
                "print_settings": f"Material: {opp['material']}",
                "descriptions":   {"mercadolivre": "", "tiktokshop": "", "shopee": ""},
                "pricing_note":   "",
            }

        # Build SKU
        import re
        words = re.sub(r"[^a-zA-Z\s]", "", opp["product_concept"]).upper().split()
        slug = f"{words[0][:4]}-{words[1][:3]}" if len(words) >= 2 else words[0][:7]
        n = 1
        while True:
            sku = f"{slug}-{n:02d}"
            if sku not in existing_skus:
                break
            n += 1

        price   = opp["estimated_price_brl"]
        cost    = opp["estimated_cost_brl"]
        margin  = round((price - cost) / price * 100, 1)

        return {
            "id":               sku,
            "name":             sheet["name_pt"],
            "description":      sheet["description_pt"],
            "tags":             sheet["tags"],
            "images":           [],
            "cost_brl":         cost,
            "base_price_brl":   price,
            "material":         opp["material"],
            "print_time_hours": None,
            "weight_grams":     None,
            "dimensions_mm":    None,
            "listings":         {},
            # Internal metadata (prefixed _ so they get stripped before catalog save)
            "_descriptions":    sheet["descriptions"],
            "_print_settings":  sheet.get("print_settings", ""),
            "_pricing_note":    sheet.get("pricing_note", ""),
            "_demand_score":    opp["demand_score"],
            "_competition":     opp["competition_level"],
            "_why":             opp["why"],
            "_best_model": {
                "source":  best_model.get("source", ""),
                "title":   best_model.get("title", ""),
                "url":     best_model.get("url", ""),
                "makes":   best_model.get("makes", 0),
                "license": best_model.get("license", ""),
            },
            "_margin_pct":      margin,
        }

    # ── Step 5: Approval Loop ────────────────────────────────────────────────

    def _approval_loop(self, opportunities: list[dict]) -> list[dict]:
        approved = []

        for i, opp in enumerate(opportunities, 1):
            product = opp.get("prepared_product")
            if not product:
                continue

            model = product.get("_best_model", {})
            desc  = product.get("_descriptions", {})

            print(f"{'─'*64}")
            print(f"  [{i}/{len(opportunities)}]  {product['id']}  —  {product['name']}\n")
            print(f"  Demand score   : {product['_demand_score']}/10")
            print(f"  Competition    : {product['_competition']}")
            print(f"  Opportunity    : {product['_why']}")
            print(f"  Cost           : R${product['cost_brl']:.2f}")
            print(f"  Selling price  : R${product['base_price_brl']:.2f}  (margin {product['_margin_pct']}%)")
            print(f"  Material       : {product['material']}")
            print(f"  Print settings : {product.get('_print_settings', '—')}")
            print(f"  Tags           : {', '.join(product['tags'][:6])}")

            if model.get("url"):
                is_free = model.get("is_free", True)
                free_tag = "FREE" if is_free else "PAID"
                print(f"\n  Best model     : {model['title']}")
                print(f"  Source         : {model['source']}  ({model['makes']} makes)")
                print(f"  License        : {model['license']}  [{free_tag}]")
                print(f"  URL            : {model['url']}")

            print(f"\n  ── Descriptions ─────────────────────────────────────")
            for platform in ["mercadolivre", "tiktokshop", "shopee"]:
                text = desc.get(platform, "")
                if text:
                    print(f"\n  [{platform.upper()}]")
                    for line in _wrap(text, 58):
                        print(f"    {line}")

            if _confirm("Approve and add this product to catalog?"):
                approved.append(product)
                print("  ✅  Approved!")
            else:
                print("  ⏭   Skipped.")

        return approved
