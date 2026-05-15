# Spec: Marketplace Integration — Order → Print Job Pipeline

**Date:** 2026-05-15
**Status:** Approved
**Scope:** Connects the Marketplace Agents Python system to PrinterDashBoard so that a paid sale on any marketplace automatically creates a print job in the farm queue.

---

## Problem

The order-to-print handoff is currently manual. A customer pays on MercadoLivre, TikTok Shop, or Shopee → someone notices → someone creates a job in the dashboard → the farm prints. The goal is to eliminate the human step entirely after initial product setup.

---

## Architecture Overview

```
Marketplace (any platform)
    ↓  order status = paid

Python Order Agent  (polls every 2 hours)
    ↓  fetches SKU map from dashboard at run start
    ↓  resolves SKU → fileAssetId
    ↓  POST /api/marketplace/orders

Next.js API  (/api/marketplace/orders)
    ↓  validates x-api-key
    ↓  idempotency check via MarketplaceOrder table
    ↓  creates N Jobs (one per unit) via jobService
    ↓  creates N QueueEntries → status QUEUED
    ↓  writes MarketplaceOrder record
    ↓  returns jobIds

BullMQ / Connector  (no changes)
    ↓  picks up jobs from global queue
    ↓  dispatches to available printer
```

---

## Data Model Changes

### `Product` — new `sku` field

```prisma
model Product {
  // ... existing fields ...
  sku  String?

  @@unique([organizationId, sku])
}
```

The owner sets this once per product (e.g. `VASE-GEO-01`) via the product form. Nullable so existing products are unaffected. Scoped to org for multi-tenancy safety.

### New model: `MarketplaceOrder`

```prisma
model MarketplaceOrder {
  id              String       @id @default(cuid())
  organizationId  String
  platform        String       // 'mercadolivre' | 'tiktokshop' | 'shopee'
  externalOrderId String
  sku             String
  quantity        Int
  jobIds          String[]     // one entry per unit
  forwardedAt     DateTime     @default(now())
  organization    Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  @@unique([organizationId, platform, externalOrderId])
  @@index([organizationId, platform])
}
```

The `@@unique([organizationId, platform, externalOrderId])` is the idempotency key. Before creating jobs, the endpoint queries this table. If a record exists, it returns the stored `jobIds` immediately without touching the job table.

---

## Authentication

New environment variable on both systems:

| System | Variable |
|---|---|
| `apps/web` | `MARKETPLACE_API_KEY` |
| Python agents | `DASHBOARD_API_KEY` |

Both hold the same value. The Python agent sends it as `x-api-key: <secret>` on every request. The dashboard validates it in a new `assertMarketplaceAccess(request)` helper (throws `UnauthorizedError` on mismatch). The Next.js middleware exempts `/api/marketplace` from session-based auth (same pattern as `/api/connectors`).

The shared secret is sufficient for an internal integration between systems the owner controls. No JWT, no OAuth.

---

## Dashboard API — New Endpoints

All under `/api/marketplace/`. Route handlers are thin; all logic lives in `marketplaceService`.

### `GET /api/marketplace/sku-map`

Returns the SKU → product mapping for all products in the org that have a `sku` set.

**Response:**
```json
{
  "success": true,
  "data": {
    "VASE-GEO-01": {
      "fileAssetId": "clxxx...",
      "productName": "Geometric Vase",
      "requiredMaterial": "PLA"
    }
  }
}
```

The Python agent calls this once per Order Agent run and holds the result in memory for the duration.

### `POST /api/marketplace/orders`

Creates print jobs for a paid marketplace order.

**Request:**
```json
{
  "platform": "mercadolivre",
  "orderId": "MLB-12345678",
  "sku": "VASE-GEO-01",
  "quantity": 2,
  "buyerName": "João Silva"
}
```

**Logic (in `marketplaceService.forwardOrder`):**
1. Check `MarketplaceOrder` for `(orgId, platform, orderId)` — if found, return `{ alreadyProcessed: true, jobIds }`
2. Look up product by `sku` and org — 422 if not found or `fileAssetId` is null
3. Find-or-create a `"Marketplace Orders"` project (slug `marketplace-orders`) — groups marketplace jobs in the `/jobs` UI without touching any shared project
4. Resolve the org's first OWNER user ID for `createdById` (jobs require a non-null creator)
5. Create `quantity` jobs via `jobService.create`, one per unit:
   - `title`: `"${productName} — ${platform} #${orderId}"`
   - `priority`: `NORMAL`
   - `status`: `QUEUED` (jobService handles this automatically)
   - `printerId`: `null` (global queue)
6. Write `MarketplaceOrder` record with all `jobIds`
7. Return `{ alreadyProcessed: false, jobIds }`

**Response (success):**
```json
{
  "success": true,
  "data": {
    "alreadyProcessed": false,
    "jobIds": ["clxxx", "clyyy"]
  }
}
```

**Error responses:**
- `401` — invalid or missing API key
- `422` — SKU not found or has no fileAsset linked
- `500` — unexpected failure (agent retries on next run)

### `GET /api/marketplace/orders`

Paginated list of `MarketplaceOrder` records. Supports `?platform=mercadolivre` filter. Powers the `/marketplace` UI page.

---

## Dashboard UI — New Pages and Changes

### `/marketplace` page

New top-level sidebar entry. Read-only status view for all forwarded marketplace orders.

**Layout:**
- Header: "Marketplace Orders"
- Four tabs: **All** | **MercadoLivre** | **TikTok Shop** | **Shopee**
- Paginated table per tab

**Table columns:**
| Column | Content |
|---|---|
| Platform | Colour-coded badge |
| Order ID | External marketplace order ID |
| SKU | e.g. `VASE-GEO-01` |
| Qty | Number of units ordered |
| Jobs | Count with links to `/jobs?search=<orderId>` |
| Forwarded | Relative timestamp |

No actions on this page. Job management stays in `/jobs` and `/queue`.

Uses existing `useApiQuery` hook pattern. No new shared components needed.

### Product form — `sku` field

One new optional text input ("SKU / Código") added to the existing product create/edit form. Plain string, max 50 chars, validated to match `^[A-Z0-9][A-Z0-9\-]*$` (uppercase, digits, hyphens). No other changes to the product UI.

---

## Python Agent Changes

### New: `src/clients/dashboard_client.py`

Thin `httpx` wrapper. Raises `DashboardError` (custom exception) on non-2xx responses.

```python
class DashboardClient:
    def get_sku_map(self) -> dict[str, dict]: ...
    def forward_order(
        self,
        platform: str,
        order_id: str,
        sku: str,
        quantity: int,
        buyer_name: str | None = None,
    ) -> list[str]: ...  # returns jobIds
```

Both methods set `x-api-key` from env and use `DASHBOARD_API_URL` as base.

### New: `data/failed_orders.json`

Dead-letter file for orders that could not be forwarded. Appended on error, entries removed on successful retry.

**Entry structure:**
```json
{
  "platform": "mercadolivre",
  "order_id": "MLB-12345678",
  "sku": "VASE-GEO-01",
  "quantity": 2,
  "buyer_name": "João Silva",
  "error": "SKU not found in dashboard",
  "failed_at": "2026-05-15T21:00:00Z",
  "retries": 0
}
```

### Updated Order Agent run flow

1. Call `dashboard_client.get_sku_map()` → hold in memory for this run
2. **Retry pass**: iterate `failed_orders.json`; attempt `forward_order` for each entry; remove on success, increment `retries` on failure; log both outcomes
3. Fetch new paid orders from marketplaces (existing logic, unchanged)
4. For each new paid order:
   a. Look up SKU in in-memory map → if missing, append to `failed_orders.json`, log clear error, skip
   b. Call `dashboard_client.forward_order(...)` → if `DashboardError`, append to `failed_orders.json`, log, skip
   c. On success: log returned `jobIds`
5. Continue to Claude triage pass (existing logic, unchanged)

**No changes** to Research, Onboarding, Listing, Pricing, Messaging, or Analytics agents.

### New env vars (Python `.env`)

```
DASHBOARD_API_URL=http://localhost:3000
DASHBOARD_API_KEY=<shared secret>
```

---

## Idempotency Guarantee

The `@@unique([organizationId, platform, externalOrderId])` constraint on `MarketplaceOrder` makes duplicate creation a DB-level error even under race conditions (e.g. two agent runs overlapping). The endpoint checks before inserting, but the constraint is the hard guarantee.

---

## What Does NOT Change

- BullMQ setup, queue names, connector runtime — untouched
- How the connector dispatches jobs to printers — untouched
- All existing dashboard pages — untouched (new jobs appear in `/jobs` and `/queue` automatically)
- All marketplace agents except Order Agent — untouched
- No webhook infrastructure — polling every 2 hours is intentional

---

## Acceptance Criteria

1. A paid order on any marketplace → within 2 hours → one `Job` per unit exists in the dashboard with status `QUEUED`, linked to the correct `FileAsset`, with no manual action from the owner
2. Jobs are visible in `/jobs` (under project "Marketplace Orders") and `/queue` immediately after creation
3. Forwarded orders appear in the `/marketplace` page grouped by platform
4. If a SKU has no match in the product catalog, the agent logs a clear error, writes to `failed_orders.json`, and skips — no crash
5. If the dashboard is unreachable, the agent writes to `failed_orders.json` and continues processing remaining orders
6. The same marketplace order ID never creates duplicate jobs regardless of how many times the agent runs
7. The connector picks up jobs through the existing BullMQ flow with zero changes to that layer

---

## Out of Scope (covered in `marketplace-agents` spec)

- Implementation of all 7 Python agents (Research, Onboarding, Listing, Pricing, Messaging, Analytics, full Order Agent)
- FastAPI control server for triggering agents from the dashboard
- Agent Control UI page (run history, progress streaming, results)
