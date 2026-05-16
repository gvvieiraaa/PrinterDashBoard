"""
models/product.py
-----------------
Core data models using Pydantic v2.
"""

from __future__ import annotations
from typing import Optional
from pydantic import BaseModel, Field
from enum import Enum


class Platform(str, Enum):
    MERCADOLIVRE = "mercadolivre"
    TIKTOKSHOP = "tiktokshop"
    SHOPEE = "shopee"


class ListingStatus(str, Enum):
    ACTIVE = "active"
    PAUSED = "paused"
    OUT_OF_STOCK = "out_of_stock"
    PENDING = "pending"


class PlatformListing(BaseModel):
    """Tracks this product's listing on a specific platform."""
    platform: Platform
    listing_id: Optional[str] = None        # ID assigned by the marketplace
    url: Optional[str] = None
    status: ListingStatus = ListingStatus.PENDING
    current_price: Optional[float] = None
    stock: int = 0
    last_synced: Optional[str] = None       # ISO datetime string


class Product(BaseModel):
    """Master product record — source of truth for your catalog."""
    id: str                                  # your internal SKU, e.g. "VASE-01"
    name: str
    description: str
    tags: list[str] = Field(default_factory=list)
    images: list[str] = Field(default_factory=list)  # local paths or URLs

    # Cost & pricing
    cost_brl: float                          # your production cost in BRL
    base_price_brl: float                    # your target selling price in BRL

    # Print specs (helpful for agents to answer customer questions)
    material: str = "PLA"
    print_time_hours: Optional[float] = None
    weight_grams: Optional[float] = None
    dimensions_mm: Optional[str] = None     # e.g. "120x80x50"

    # Per-platform listings
    listings: dict[Platform, PlatformListing] = Field(default_factory=dict)

    def margin_at(self, price: float) -> float:
        """Returns margin % at a given price."""
        return ((price - self.cost_brl) / price) * 100


class Order(BaseModel):
    platform: Platform
    order_id: str
    product_id: str
    quantity: int
    total_price: float
    status: str                              # e.g. "paid", "shipped", "delivered"
    buyer_name: Optional[str] = None
    buyer_message: Optional[str] = None
    created_at: str                          # ISO datetime string


class CustomerMessage(BaseModel):
    platform: Platform
    message_id: str
    order_id: Optional[str] = None
    product_id: Optional[str] = None
    customer_name: Optional[str] = None
    text: str
    is_review: bool = False
    rating: Optional[int] = None            # 1–5 stars if review
    replied: bool = False
    created_at: str
