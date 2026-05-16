"""
config/settings.py
------------------
Central configuration. Copy this to settings_local.py and fill in your real keys.
Never commit settings_local.py to git.
"""

import os
from dotenv import load_dotenv

load_dotenv()

# ── Anthropic ────────────────────────────────────────────────────────────────
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "YOUR_ANTHROPIC_KEY")
LLM_MODEL = "claude-sonnet-4-20250514"

# ── MercadoLivre ─────────────────────────────────────────────────────────────
ML_APP_ID = os.getenv("ML_APP_ID", "")
ML_SECRET_KEY = os.getenv("ML_SECRET_KEY", "")
ML_ACCESS_TOKEN = os.getenv("ML_ACCESS_TOKEN", "")
ML_REFRESH_TOKEN = os.getenv("ML_REFRESH_TOKEN", "")
ML_SELLER_ID = os.getenv("ML_SELLER_ID", "")
ML_SITE_ID = "MLB"  # Brazil. Change to MLA (Argentina), MLM (Mexico), etc.

# ── TikTok Shop ──────────────────────────────────────────────────────────────
TIKTOK_APP_KEY = os.getenv("TIKTOK_APP_KEY", "")
TIKTOK_APP_SECRET = os.getenv("TIKTOK_APP_SECRET", "")
TIKTOK_ACCESS_TOKEN = os.getenv("TIKTOK_ACCESS_TOKEN", "")
TIKTOK_SHOP_ID = os.getenv("TIKTOK_SHOP_ID", "")

# ── Shopee ────────────────────────────────────────────────────────────────────
SHOPEE_PARTNER_ID = os.getenv("SHOPEE_PARTNER_ID", "")
SHOPEE_PARTNER_KEY = os.getenv("SHOPEE_PARTNER_KEY", "")
SHOPEE_ACCESS_TOKEN = os.getenv("SHOPEE_ACCESS_TOKEN", "")
SHOPEE_REFRESH_TOKEN = os.getenv("SHOPEE_REFRESH_TOKEN", "")
SHOPEE_SHOP_ID = os.getenv("SHOPEE_SHOP_ID", "")

# ── Scheduler ────────────────────────────────────────────────────────────────
# How often each agent runs (in minutes) — startup-friendly, very low cost.
# Upgrade each interval as your sales volume grows.
SCHEDULE = {
    "listing":   1440,  # once/day  — descriptions only regenerate on product changes
    "pricing":   1440,  # once/day  — morning price check
    "orders":    120,   # every 2h  — catch new orders without burning tokens
    "messaging": 240,   # every 4h  — reply window still under 4h
    "analytics": 1440,  # once/day  — evening report
}

# Listing cache: skip LLM call if product hasn't changed since last run.
# Set to False to force-regenerate all descriptions.
LISTING_CACHE_ENABLED = True
LISTING_CACHE_PATH    = "data/listing_cache.json"

# ── STL Model Sources ─────────────────────────────────────────────────────────
# Get a free token at https://www.thingiverse.com/developers
THINGIVERSE_TOKEN = os.getenv("THINGIVERSE_TOKEN", "")
# MakerWorld, Printables and Cults3D don't need tokens.

# ── Product catalog ───────────────────────────────────────────────────────────
CATALOG_PATH = "data/products.json"

# ── Pricing rules ─────────────────────────────────────────────────────────────
PRICING = {
    "min_margin_percent": 30,       # never go below 30% margin
    "competitor_beat_by": 0.02,     # undercut competitors by 2%
    "max_discount_percent": 20,     # never discount more than 20%
}
