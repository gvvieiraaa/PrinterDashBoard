# Product Catalog & Create Job — Design Spec

**Date:** 2026-05-11  
**Status:** Approved  
**Scope:** Product catalog with quick-queue, pricing calculator, and custom job wizard

---

## Overview

Two ways to create a print job:

| Path | Route | When to use |
|------|-------|-------------|
| **Catalog → Quick Queue** | `/catalog` | Pre-configured product, common case |
| **Custom Wizard** | `/jobs/new` | One-off job not tied to a product |

Both paths produce a `Job` + `QueueEntry`. The catalog will also be the e-commerce integration point (products expose marketplace prices via API).

---

## New Data Models

### `Product`

Pre-configured print bundle. Pricing is always calculated on-the-fly from org rates — never stored.

```
Product {
  id                    String   @id
  organizationId        String
  name                  String
  description           String?
  fileAssetId           String
  printProfileId        String
  weightGrams           Float
  estimatedPrintHours   Float
  estimatedLaborHours   Float
  suppliesCost          Float    // insumos (R$)
  packagingCost         Float    // embalagem (R$)
  active                Boolean  @default(true)
  createdAt             DateTime
  updatedAt             DateTime
}
```

### `OrgPricingConfig`

One row per organization, configurable in admin.

```
OrgPricingConfig {
  id                          String   @id
  organizationId              String   @unique
  filamentRatePerGram         Float    // R$/g
  electricityRatePerHour      Float    // R$/h
  printerDepreciationPerHour  Float    // R$/h
  laborRatePerHour            Float    // R$/h
  finalMultiplier             Float    @default(1.10)
  suggestedMultiplier         Float    @default(2.30)  // applied to Final
  marketplaceMultiplier       Float    @default(1.36)  // applied to Suggested
  updatedAt                   DateTime
}
```

### Pricing formula (server-side, always recalculated)

```
filamentCost  = weightGrams × filamentRatePerGram
electricityCost = estimatedPrintHours × electricityRatePerHour
printerCost   = estimatedPrintHours × printerDepreciationPerHour
laborCost     = estimatedLaborHours × laborRatePerHour
subtotal      = filamentCost + electricityCost + printerCost + laborCost + suppliesCost + packagingCost
final         = subtotal × finalMultiplier
suggested     = final × suggestedMultiplier
marketplace   = suggested × marketplaceMultiplier
```

---

## New API Routes

### Products
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/products` | List active products with calculated pricing |
| POST | `/api/products` | Create product |
| GET | `/api/products/:id` | Get product with calculated pricing |
| PATCH | `/api/products/:id` | Update product |
| DELETE | `/api/products/:id` | Soft delete (sets `active=false`) |
| POST | `/api/products/:id/queue` | Quick-queue: creates Job + QueueEntry |

`POST /api/products/:id/queue` body:
```json
{ "quantity": 1, "priority": "NORMAL", "printerId": null }
```

### Pricing Config
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/pricing-config` | Get org pricing config |
| PUT | `/api/pricing-config` | Update org pricing config |

### Supporting routes (needed by wizard)
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/projects` | List org projects |
| GET | `/api/projects/:id/files` | List file assets for a project |
| GET | `/api/print-profiles` | List org print profiles |

---

## Feature 1: Product Catalog (`/catalog`)

### Page layout
- Top bar: "Catalog" heading + "New Product" button (links to `/catalog/new`)
- Grid of `ProductCard` components (3 cols on desktop, 2 on tablet, 1 on mobile)
- Empty state when no products exist

### `ProductCard`
Displays: product name, material (from print profile), weight, suggested price badge, "View" button.

### `ProductSlideOver`
Opens on card click. Sections:
1. **Header** — name, description, specs (weight, print time, material)
2. **Cost breakdown** — line items: filament, electricity, printer, labor, supplies, packaging → subtotal
3. **Price tiers** — Final / Sugerido / Marketplace in distinct visual blocks
4. **Actions** — "Queue" button (primary), "Edit" link

### `QueueProductModal`
Opens from "Queue" button in slide-over. Fields:
- Quantity (number input, min 1)
- Priority (4-button toggle: LOW / NORMAL / HIGH / URGENT, default NORMAL)
- Printer (optional dropdown, defaults to global queue)

On submit: `POST /api/products/:id/queue` → success toast "Job queued" → modal closes.

---

## Feature 2: Product Management

### Create/Edit form (`/catalog/new`, `/catalog/:id/edit`)
Full page form. Sections:
1. **Basic info** — name, description
2. **Print config** — file asset picker (project → file selector), print profile picker
3. **Physical specs** — weight (g), estimated print time (h:mm), estimated labor time (h:mm)
4. **Fixed costs** — supplies (R$), packaging (R$)
5. **Live pricing preview** — recalculates as user types, shows all 3 price tiers

Pricing preview fetches `OrgPricingConfig` on mount and recalculates client-side.

---

## Feature 3: Custom Job Wizard (`/jobs/new`)

6-step linear wizard. State in React `useState`. No URL per step.

| Step | Content | Validation |
|------|---------|------------|
| 1 — Project | Searchable card list of projects | Project selected |
| 2 — File | `.3mf` files from selected project (resets on project change) | File selected |
| 3 — Print Profile | Card list: name, layer height, material | Profile selected |
| 4 — Settings | Title (pre-filled from file name), quantity, priority, optional printer | Title non-empty, qty ≥ 1 |
| 5 — Pricing | Cost calculator: weight + times inputs, org rates applied, shows 3 tiers. All inputs editable for overrides. | — (optional step, can skip) |
| 6 — Review | Read-only summary of all selections + Confirm button | — |

On confirm: `POST /api/jobs` → redirect to `/jobs/:newId`.

Progress bar shows `Step N of 6` at top. Prev always available except step 1. Next disabled until step validation passes.

---

## Component Structure

```
components/
  catalog/
    product-card.tsx
    product-slide-over.tsx
    queue-product-modal.tsx
    pricing-breakdown.tsx       ← shared by slide-over and wizard step 5
  jobs/
    create-job-wizard/
      wizard-progress.tsx
      step-project.tsx
      step-file.tsx
      step-print-profile.tsx
      step-settings.tsx
      step-pricing.tsx
      step-review.tsx

app/
  catalog/
    page.tsx
    new/page.tsx
    [id]/edit/page.tsx
  jobs/
    new/page.tsx                ← already exists as placeholder

hooks/
  use-products.ts
  use-product.ts
  use-pricing-config.ts
  use-projects.ts
  use-project-files.ts
  use-print-profiles.ts

lib/api/
  products.ts
  pricing-config.ts
  projects.ts
  print-profiles.ts
```

---

## Sidebar Navigation

Add "Catalog" entry to the sidebar between Dashboard and Jobs.

---

## Schema Changes Summary

1. Add `Product` model to `prisma/schema.prisma`
2. Add `OrgPricingConfig` model to `prisma/schema.prisma`
3. Run `pnpm db:migrate:dev` + `pnpm db:generate`

---

## Implementation Order

1. Schema migration (Product + OrgPricingConfig)
2. Repositories + services + mappers for both models
3. API routes (products CRUD + queue, pricing-config, projects, files, print-profiles)
4. Catalog page + ProductCard + ProductSlideOver + QueueProductModal
5. Product create/edit form with live pricing preview
6. Custom job wizard (`/jobs/new`)
7. Wire "New Job" button on `/jobs` to `/jobs/new`
8. Add Catalog to sidebar
