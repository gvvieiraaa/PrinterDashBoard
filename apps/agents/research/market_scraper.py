"""
research/market_scraper.py
--------------------------
Scrapes MercadoLivre, TikTok Shop and Shopee to find what 3D printed
products are actually selling well in Brazil right now.

Strategy: uses httpx to call each platform's public search/ranking APIs
and returns structured demand signals (sales rank, review count, price range).
No login required for read-only search.
"""

import httpx
import time
import hashlib
import hmac
import re
from urllib.parse import quote

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (compatible; MarketplaceResearchBot/1.0; "
        "+https://github.com/yourstore/marketplace-agents)"
    ),
    "Accept-Language": "pt-BR,pt;q=0.9",
}

SEARCH_TERMS = [
    "impressão 3D",
    "produto impresso 3D",
    "decoração 3D impresso",
    "3D print",
    "peça impressa 3D",
    "suporte impresso 3D",
    "organizador 3D",
    "miniatura impressa 3D",
    "vaso 3D",
    "chaveiro 3D",
]


# ── MercadoLivre ─────────────────────────────────────────────────────────────

def search_mercadolivre(max_per_term: int = 5) -> list[dict]:
    """
    Uses ML public search API (no auth needed for search).
    Returns items sorted by relevance/sales.
    """
    results = []
    seen_ids = set()

    for term in SEARCH_TERMS[:5]:  # limit to 5 terms to save quota
        try:
            url = "https://api.mercadolibre.com/sites/MLB/search"
            params = {
                "q": term,
                "limit": max_per_term,
                "sort": "relevance",
                "condition": "new",
            }
            r = httpx.get(url, params=params, headers=HEADERS, timeout=10)
            r.raise_for_status()
            data = r.json()

            for item in data.get("results", []):
                if item["id"] in seen_ids:
                    continue
                seen_ids.add(item["id"])

                results.append({
                    "platform":      "mercadolivre",
                    "id":            item["id"],
                    "title":         item.get("title", ""),
                    "price":         item.get("price", 0),
                    "sold_quantity": item.get("sold_quantity", 0),
                    "reviews":       item.get("reviews", {}).get("rating_average", 0),
                    "url":           item.get("permalink", ""),
                    "thumbnail":     item.get("thumbnail", ""),
                    "seller":        item.get("seller", {}).get("nickname", ""),
                    "search_term":   term,
                })

            time.sleep(0.5)  # be polite

        except Exception as e:
            print(f"  [ML] Error on '{term}': {e}")

    return results


# ── Shopee (public search API) ────────────────────────────────────────────────

def search_shopee(max_per_term: int = 5) -> list[dict]:
    """
    Shopee has a public search endpoint used by the web frontend.
    No auth needed. Returns items with sales/ratings.
    """
    results = []
    seen_ids = set()

    for term in SEARCH_TERMS[:5]:
        try:
            url = "https://shopee.com.br/api/v4/search/search_items"
            params = {
                "by":             "relevancy",
                "keyword":        term,
                "limit":          max_per_term,
                "newest":         0,
                "order":          "desc",
                "page_type":      "search",
                "scenario":       "PAGE_GLOBAL_SEARCH",
                "version":        2,
                "shopid":         "",
            }
            headers = {
                **HEADERS,
                "Referer":  f"https://shopee.com.br/search?keyword={quote(term)}",
                "x-api-source": "pc",
            }
            r = httpx.get(url, params=params, headers=headers, timeout=10)
            r.raise_for_status()
            data = r.json()

            for item_wrap in data.get("items", []):
                item = item_wrap.get("item_basic", item_wrap)
                item_id = str(item.get("itemid", item.get("item_id", "")))
                if not item_id or item_id in seen_ids:
                    continue
                seen_ids.add(item_id)

                results.append({
                    "platform":      "shopee",
                    "id":            item_id,
                    "title":         item.get("name", ""),
                    "price":         item.get("price", 0) / 100000,  # Shopee stores in cents×100
                    "sold_quantity": item.get("historical_sold", item.get("sold", 0)),
                    "reviews":       item.get("item_rating", {}).get("rating_star", 0),
                    "url":           f"https://shopee.com.br/product/{item.get('shopid','')}/{item_id}",
                    "thumbnail":     f"https://cf.shopee.com.br/file/{item.get('image','')}",
                    "seller":        item.get("shop_name", ""),
                    "search_term":   term,
                })

            time.sleep(0.5)

        except Exception as e:
            print(f"  [Shopee] Error on '{term}': {e}")

    return results


# ── TikTok (public discovery — no Shop API needed for research) ───────────────

def search_tiktok_trending(max_results: int = 10) -> list[dict]:
    """
    TikTok Shop's public product discovery endpoint.
    Returns trending products tagged with 3D print related hashtags.
    Note: TikTok Shop search requires a valid shop region; we use Brazil (BR).
    """
    results = []

    try:
        url = "https://www.tiktok.com/api/search/item/full/"
        params = {
            "keyword":   "produto impresso 3D",
            "region":    "BR",
            "language":  "pt-BR",
            "count":     max_results,
            "cursor":    0,
        }
        headers = {
            **HEADERS,
            "Referer": "https://www.tiktok.com/",
        }
        r = httpx.get(url, params=params, headers=headers, timeout=10)
        r.raise_for_status()
        data = r.json()

        for item in data.get("item_list", []):
            stats = item.get("stats", {})
            results.append({
                "platform":      "tiktokshop",
                "id":            item.get("id", ""),
                "title":         item.get("desc", ""),
                "price":         0,  # not available in organic search
                "sold_quantity": stats.get("diggCount", 0),  # use likes as proxy for demand
                "reviews":       0,
                "url":           f"https://www.tiktok.com/@{item.get('author',{}).get('uniqueId','')}/video/{item.get('id','')}",
                "thumbnail":     item.get("video", {}).get("cover", ""),
                "seller":        item.get("author", {}).get("nickname", ""),
                "search_term":   "produto impresso 3D",
            })

    except Exception as e:
        print(f"  [TikTok] Error: {e}")

    return results


def run_market_research() -> list[dict]:
    """Run all platform scrapers and return combined results."""
    print("  Searching MercadoLivre...", flush=True)
    ml = search_mercadolivre()
    print(f"  → {len(ml)} products found")

    print("  Searching Shopee...", flush=True)
    sh = search_shopee()
    print(f"  → {len(sh)} products found")

    print("  Searching TikTok trending...", flush=True)
    tk = search_tiktok_trending()
    print(f"  → {len(tk)} products found")

    return ml + sh + tk
