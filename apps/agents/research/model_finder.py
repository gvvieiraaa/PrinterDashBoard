"""
research/model_finder.py
------------------------
Finds free STL / 3MF models for a given product concept across:
  - MakerWorld  (Bambu Lab — principal source, best quality filters)
  - Printables  (Prusa)
  - Thingiverse (MakerBot)
  - Cults3D     (curated designs, some paid)

Each function returns a list of ModelResult dicts:
{
    "source":        str   — platform name
    "model_id":      str
    "title":         str
    "author":        str
    "url":           str   — page URL
    "download_url":  str   — direct STL/3MF URL (if available without login)
    "thumbnail":     str
    "likes":         int
    "makes":         int   — number of people who printed it (strong demand signal)
    "downloads":     int
    "license":       str   — e.g. "CC BY", "CC BY-NC-SA"
    "is_free":       bool
    "tags":          list[str]
}
"""

import httpx
import time

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (compatible; MarketplaceResearchBot/1.0)"
    ),
    "Accept": "application/json",
}


# ── MakerWorld ────────────────────────────────────────────────────────────────

def search_makerworld(query: str, max_results: int = 8) -> list[dict]:
    """
    MakerWorld public API — no auth needed for search.
    Sorts by 'makes' (prints) which is the best demand proxy.
    Docs: https://makerworld.com (reverse engineered from frontend calls)
    """
    results = []
    try:
        url = "https://makerworld.com/api/v1/design-service/design/page"
        params = {
            "keyword":  query,
            "sortBy":   "makes",     # most printed first
            "category": "",
            "page":     1,
            "size":     max_results,
        }
        headers = {
            **HEADERS,
            "Referer": "https://makerworld.com/",
            "Origin":  "https://makerworld.com",
        }
        r = httpx.get(url, params=params, headers=headers, timeout=12)
        r.raise_for_status()
        data = r.json()

        for item in data.get("hits", data.get("data", {}).get("hits", [])):
            results.append({
                "source":       "makerworld",
                "model_id":     str(item.get("id", "")),
                "title":        item.get("title", ""),
                "author":       item.get("designCreator", {}).get("name", ""),
                "url":          f"https://makerworld.com/en/models/{item.get('id','')}",
                "download_url": "",  # requires login; direct user to URL
                "thumbnail":    item.get("cover", {}).get("url", ""),
                "likes":        item.get("likeCount", 0),
                "makes":        item.get("makeCount", item.get("printCount", 0)),
                "downloads":    item.get("downloadCount", 0),
                "license":      item.get("license", "unknown"),
                "is_free":      item.get("price", 0) == 0,
                "tags":         item.get("tags", []),
            })

    except Exception as e:
        print(f"  [MakerWorld] Error on '{query}': {e}")

    return results


# ── Printables ────────────────────────────────────────────────────────────────

def search_printables(query: str, max_results: int = 8) -> list[dict]:
    """
    Printables (Prusa) GraphQL API — public, no auth needed.
    """
    results = []
    try:
        gql = {
            "operationName": "PrintSearch",
            "variables": {
                "filter": {
                    "q":        query,
                    "ordering": "-makes",
                },
                "page":  1,
                "limit": max_results,
            },
            "query": """
query PrintSearch($filter: PrintFilterInput, $page: Int, $limit: Int) {
  prints(filter: $filter, page: $page, limit: $limit) {
    items {
      id slug name
      user { publicUsername }
      image { filePath }
      likesCount makesCount downloadCount
      license { name }
      tags { name }
    }
  }
}
""",
        }
        r = httpx.post(
            "https://api.printables.com/graphql/",
            json=gql,
            headers={**HEADERS, "Content-Type": "application/json"},
            timeout=12,
        )
        r.raise_for_status()
        items = r.json().get("data", {}).get("prints", {}).get("items", [])

        for item in items:
            img = item.get("image", {}) or {}
            results.append({
                "source":       "printables",
                "model_id":     str(item.get("id", "")),
                "title":        item.get("name", ""),
                "author":       item.get("user", {}).get("publicUsername", ""),
                "url":          f"https://www.printables.com/model/{item.get('id','')}-{item.get('slug','')}",
                "download_url": "",
                "thumbnail":    f"https://media.printables.com/{img.get('filePath', '')}",
                "likes":        item.get("likesCount", 0),
                "makes":        item.get("makesCount", 0),
                "downloads":    item.get("downloadCount", 0),
                "license":      item.get("license", {}).get("name", "unknown") if item.get("license") else "unknown",
                "is_free":      True,
                "tags":         [t["name"] for t in item.get("tags", [])],
            })

    except Exception as e:
        print(f"  [Printables] Error on '{query}': {e}")

    return results


# ── Thingiverse ───────────────────────────────────────────────────────────────

def search_thingiverse(query: str, max_results: int = 8) -> list[dict]:
    """
    Thingiverse public API.
    Requires a free API key — get one at https://www.thingiverse.com/developers
    Set THINGIVERSE_TOKEN in your .env.
    """
    import os
    token = os.getenv("THINGIVERSE_TOKEN", "")

    results = []
    try:
        url = "https://api.thingiverse.com/search/"
        params = {
            "q":        query,
            "sort":     "makes",
            "per_page": max_results,
            "page":     1,
            "type":     "things",
        }
        headers = {
            **HEADERS,
            "Authorization": f"Bearer {token}" if token else "",
        }
        r = httpx.get(url + query, params=params, headers=headers, timeout=12)
        if r.status_code == 401:
            print("  [Thingiverse] No API token set — skipping. Add THINGIVERSE_TOKEN to .env")
            return []
        r.raise_for_status()
        items = r.json().get("hits", [])

        for item in items:
            results.append({
                "source":       "thingiverse",
                "model_id":     str(item.get("id", "")),
                "title":        item.get("name", ""),
                "author":       item.get("creator", {}).get("name", ""),
                "url":          item.get("public_url", ""),
                "download_url": "",
                "thumbnail":    item.get("thumbnail", ""),
                "likes":        item.get("like_count", 0),
                "makes":        item.get("make_count", 0),
                "downloads":    item.get("download_count", 0),
                "license":      item.get("license", "unknown"),
                "is_free":      True,
                "tags":         [t["name"] for t in item.get("tags", [])],
            })

    except Exception as e:
        print(f"  [Thingiverse] Error on '{query}': {e}")

    return results


# ── Cults3D ───────────────────────────────────────────────────────────────────

def search_cults3d(query: str, max_results: int = 6) -> list[dict]:
    """
    Cults3D — uses their public search page (HTML scrape fallback).
    Their API is private; we parse the JSON-LD embedded in the search results.
    """
    import json as _json
    import re

    results = []
    try:
        url = f"https://cults3d.com/en/3d-models/search?q={query}&sort=likes"
        headers = {
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36",
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
        }
        r = httpx.get(url, headers=headers, timeout=15, follow_redirects=True)
        r.raise_for_status()

        # Extract JSON-LD blocks from the HTML
        matches = re.findall(
            r'<script[^>]+type="application/ld\+json"[^>]*>(.*?)</script>',
            r.text, re.DOTALL
        )
        count = 0
        for raw in matches:
            try:
                obj = _json.loads(raw.strip())
                if obj.get("@type") != "Product":
                    continue
                results.append({
                    "source":       "cults3d",
                    "model_id":     obj.get("sku", ""),
                    "title":        obj.get("name", ""),
                    "author":       obj.get("brand", {}).get("name", ""),
                    "url":          obj.get("url", ""),
                    "download_url": "",
                    "thumbnail":    obj.get("image", [""])[0] if isinstance(obj.get("image"), list) else obj.get("image", ""),
                    "likes":        0,
                    "makes":        0,
                    "downloads":    0,
                    "license":      "see page",
                    "is_free":      True,
                    "tags":         [],
                })
                count += 1
                if count >= max_results:
                    break
            except Exception:
                continue

    except Exception as e:
        print(f"  [Cults3D] Error on '{query}': {e}")

    return results


# ── Combined runner ───────────────────────────────────────────────────────────

def find_models_for_product(product_concept: str, max_per_source: int = 6) -> list[dict]:
    """
    Search all 4 sources for a given product concept and return combined results
    sorted by 'makes' descending (most printed = most validated demand).
    """
    all_models = []

    print(f"    MakerWorld...",  end=" ", flush=True)
    mw = search_makerworld(product_concept, max_per_source)
    print(f"{len(mw)} found")
    all_models.extend(mw)
    time.sleep(0.4)

    print(f"    Printables...", end=" ", flush=True)
    pr = search_printables(product_concept, max_per_source)
    print(f"{len(pr)} found")
    all_models.extend(pr)
    time.sleep(0.4)

    print(f"    Thingiverse...", end=" ", flush=True)
    tv = search_thingiverse(product_concept, max_per_source)
    print(f"{len(tv)} found")
    all_models.extend(tv)
    time.sleep(0.4)

    print(f"    Cults3D...",    end=" ", flush=True)
    cu = search_cults3d(product_concept, max_per_source)
    print(f"{len(cu)} found")
    all_models.extend(cu)

    # Sort by makes (most printed first)
    all_models.sort(key=lambda m: m.get("makes", 0), reverse=True)
    return all_models
