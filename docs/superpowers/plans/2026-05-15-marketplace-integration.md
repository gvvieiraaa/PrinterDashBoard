# Marketplace Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect the Python Marketplace Agents Order Agent to PrinterDashBoard so that a paid sale on MercadoLivre, TikTok Shop, or Shopee automatically creates print jobs in the farm queue with no manual intervention.

**Architecture:** A `/api/marketplace/` namespace on the dashboard handles machine-to-machine requests validated by a shared `x-api-key` secret. `MarketplaceOrder` stores idempotency records keyed on `(organizationId, platform, externalOrderId)`. Products get a `sku` field that powers a SKU-map endpoint the Python agent calls once per run to resolve SKU → fileAssetId. One Job per unit is created via the existing `jobService.create` and enters the global queue automatically. Failed-to-forward orders land in `data/failed_orders.json` on the Python side and are retried on the next run.

**Tech Stack:** Next.js 15 App Router, Prisma + PostgreSQL, Zod, `safeRouteHandler`, `parsePagination`, existing `jobService.create`; Python 3.11+, `httpx`, `pydantic`.

> **Note:** This project has no automated tests. Use `pnpm typecheck` as the primary correctness check after each task. The Python project is a separate repo — Tasks 9–10 target files in that project root, not this one.

---

## File Map

### New — dashboard (`apps/web`)
| File | Responsibility |
|---|---|
| `apps/web/lib/api/assert-marketplace-access.ts` | Shared-secret validation helper |
| `apps/web/server/repositories/marketplace-repository.ts` | `MarketplaceOrder` DB access |
| `apps/web/server/services/marketplace-service.ts` | `getSkuMap`, `forwardOrder`, `listOrders` |
| `apps/web/app/api/marketplace/sku-map/route.ts` | `GET` SKU map |
| `apps/web/app/api/marketplace/orders/route.ts` | `POST` forward order + `GET` list |
| `apps/web/lib/api/marketplace.ts` | Frontend typed API client |
| `apps/web/hooks/use-marketplace-orders.ts` | React hook for orders list |
| `apps/web/components/marketplace/orders-table.tsx` | Read-only table component |
| `apps/web/app/marketplace/page.tsx` | `/marketplace` page with platform tabs |

### Modified — dashboard
| File | What changes |
|---|---|
| `prisma/schema.prisma` | `sku` on `Product`; new `MarketplaceOrder` model; relation on `Organization` |
| `apps/web/lib/env.ts` | Add `MARKETPLACE_API_KEY` |
| `apps/web/middleware.ts` | Exempt `/api/marketplace` |
| `apps/web/lib/api/types.ts` | Add `MarketplaceOrderDto`; add `sku` to `ProductDto` |
| `apps/web/server/services/product-service.ts` | Accept `sku` in `create` + `update` |
| `apps/web/components/catalog/product-form.tsx` | Add SKU input field |
| `apps/web/components/layout/sidebar.tsx` | Add Marketplace nav entry |
| `.env.example` | Document `MARKETPLACE_API_KEY` |

### New — Python agents project
| File | Responsibility |
|---|---|
| `src/clients/dashboard_client.py` | httpx wrapper for dashboard API |
| `src/utils/failed_orders.py` | Read/write/retry `data/failed_orders.json` |

### Modified — Python agents project
| File | What changes |
|---|---|
| `src/agents/order_agent.py` | Add SKU map fetch, per-order forwarding, retry pass |
| `.env.example` | Add `DASHBOARD_API_URL`, `DASHBOARD_API_KEY` |
| `requirements.txt` | Ensure `httpx>=0.27` present |

---

## Task 1: Prisma Schema — `sku` on Product + `MarketplaceOrder` model

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Add `sku` field to the `Product` model**

Open `prisma/schema.prisma`, locate the `Product` model, and add `sku` as the last field before any `@@` directives:

```prisma
  sku             String?
```

Then add the unique constraint inside the model (alongside any existing `@@index` lines):

```prisma
  @@unique([organizationId, sku])
```

- [ ] **Step 2: Add `marketplaceOrders` relation to `Organization`**

Locate the `Organization` model and add the following line after `products Product[]`:

```prisma
  marketplaceOrders MarketplaceOrder[]
```

- [ ] **Step 3: Add the `MarketplaceOrder` model**

Append the following model at the end of `prisma/schema.prisma`:

```prisma
model MarketplaceOrder {
  id              String       @id @default(cuid())
  organizationId  String
  platform        String
  externalOrderId String
  sku             String
  quantity        Int
  jobIds          String[]
  forwardedAt     DateTime     @default(now())
  organization    Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  @@unique([organizationId, platform, externalOrderId])
  @@index([organizationId, platform])
}
```

- [ ] **Step 4: Apply schema and regenerate Prisma client**

```bash
pnpm db:generate
```

If that fails due to migration advisory lock issues (common in this project), use:

```bash
npx prisma db push --accept-data-loss
pnpm db:generate
```

Expected output: `✓ Generated Prisma Client`

- [ ] **Step 5: Typecheck**

```bash
pnpm typecheck
```

Expected: all workspaces pass with no errors.

- [ ] **Step 6: Commit**

```bash
git add prisma/schema.prisma
git commit -m "feat(schema): add sku to Product and add MarketplaceOrder model"
```

---

## Task 2: Env + Auth Helper + Middleware

**Files:**
- Modify: `apps/web/lib/env.ts`
- Create: `apps/web/lib/api/assert-marketplace-access.ts`
- Modify: `apps/web/middleware.ts`
- Modify: `.env.example`

- [ ] **Step 1: Add `MARKETPLACE_API_KEY` to the env schema**

Open `apps/web/lib/env.ts`. Add `MARKETPLACE_API_KEY` to the Zod schema and the parse call:

```typescript
import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default('Bambu Farm Control'),
  AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters'),
  AUTH_SESSION_TTL_HOURS: z.coerce.number().int().positive().default(12),
  MARKETPLACE_API_KEY: z.string().min(16).optional(),
});

export const env = envSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  AUTH_SECRET: process.env.AUTH_SECRET,
  AUTH_SESSION_TTL_HOURS: process.env.AUTH_SESSION_TTL_HOURS,
  MARKETPLACE_API_KEY: process.env.MARKETPLACE_API_KEY,
});
```

Optional here so the app boots without it in environments where the agent isn't connected.

- [ ] **Step 2: Create the auth helper**

Create `apps/web/lib/api/assert-marketplace-access.ts`:

```typescript
import { DomainError } from '@/lib/errors';
import { env } from '@/lib/env';

export function assertMarketplaceAccess(request: Request): void {
  const apiKey = request.headers.get('x-api-key');
  if (!env.MARKETPLACE_API_KEY || !apiKey || apiKey !== env.MARKETPLACE_API_KEY) {
    throw new DomainError('UNAUTHORIZED', 'Invalid or missing API key', 401);
  }
}
```

- [ ] **Step 3: Exempt `/api/marketplace` from session middleware**

Open `apps/web/middleware.ts`. Add `MARKETPLACE_PREFIX` alongside the existing `CONNECTOR_PREFIX`:

```typescript
const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout'];
const CONNECTOR_PREFIX = '/api/connectors';
const MARKETPLACE_PREFIX = '/api/marketplace';
```

Update the exemption check:

```typescript
  if (
    PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`)) ||
    pathname.startsWith(CONNECTOR_PREFIX) ||
    pathname.startsWith(MARKETPLACE_PREFIX) ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon')
  ) {
    return NextResponse.next();
  }
```

- [ ] **Step 4: Add env var to `.env.example`**

Open `.env.example` (root of repo) and add:

```
# Marketplace integration — shared secret between Python agents and dashboard
MARKETPLACE_API_KEY=change-me-at-least-16-chars
```

- [ ] **Step 5: Add the key to your local `.env`**

```bash
echo 'MARKETPLACE_API_KEY=dev-marketplace-secret-key' >> .env
```

- [ ] **Step 6: Typecheck**

```bash
pnpm typecheck
```

Expected: all workspaces pass.

- [ ] **Step 7: Commit**

```bash
git add apps/web/lib/env.ts apps/web/lib/api/assert-marketplace-access.ts apps/web/middleware.ts .env.example
git commit -m "feat(marketplace): add API key auth helper and middleware exemption"
```

---

## Task 3: Types + Marketplace Repository

**Files:**
- Modify: `apps/web/lib/api/types.ts`
- Create: `apps/web/server/repositories/marketplace-repository.ts`

- [ ] **Step 1: Add `MarketplaceOrderDto` to types**

Open `apps/web/lib/api/types.ts` and add at the end:

```typescript
export interface MarketplaceOrderDto {
  id: string;
  platform: string;
  externalOrderId: string;
  sku: string;
  quantity: number;
  jobIds: string[];
  forwardedAt: string;
}
```

Also add `sku` to `ProductDto` (find the existing `ProductDto` interface and add the field):

```typescript
  sku: string | null;
```

Add it after `active: boolean` in `ProductDto`.

- [ ] **Step 2: Create the marketplace repository**

Create `apps/web/server/repositories/marketplace-repository.ts`:

```typescript
import { db } from '@/lib/db';

export const marketplaceRepository = {
  async findOrder(organizationId: string, platform: string, externalOrderId: string) {
    return db.marketplaceOrder.findUnique({
      where: {
        organizationId_platform_externalOrderId: {
          organizationId,
          platform,
          externalOrderId,
        },
      },
    });
  },

  async createOrder(data: {
    organizationId: string;
    platform: string;
    externalOrderId: string;
    sku: string;
    quantity: number;
    jobIds: string[];
  }) {
    return db.marketplaceOrder.create({ data });
  },

  async listOrders(args: {
    organizationId: string;
    platform?: string;
    skip: number;
    take: number;
  }) {
    const where = {
      organizationId: args.organizationId,
      ...(args.platform ? { platform: args.platform } : {}),
    };
    const [items, total] = await Promise.all([
      db.marketplaceOrder.findMany({
        where,
        orderBy: { forwardedAt: 'desc' },
        skip: args.skip,
        take: args.take,
      }),
      db.marketplaceOrder.count({ where }),
    ]);
    return { items, total };
  },
};
```

- [ ] **Step 3: Typecheck**

```bash
pnpm typecheck
```

Expected: passes.

- [ ] **Step 4: Commit**

```bash
git add apps/web/lib/api/types.ts apps/web/server/repositories/marketplace-repository.ts
git commit -m "feat(marketplace): add MarketplaceOrderDto and repository"
```

---

## Task 4: Marketplace Service

**Files:**
- Create: `apps/web/server/services/marketplace-service.ts`

- [ ] **Step 1: Create the service**

Create `apps/web/server/services/marketplace-service.ts`:

```typescript
import { db } from '@/lib/db';

import { DomainError } from '@/lib/errors';
import { jobService } from './job-service';
import { marketplaceRepository } from '../repositories/marketplace-repository';

const MARKETPLACE_PROJECT_SLUG = 'marketplace-orders';

async function findOrCreateMarketplaceProject(organizationId: string): Promise<string> {
  const existing = await db.project.findFirst({
    where: { organizationId, slug: MARKETPLACE_PROJECT_SLUG },
    select: { id: true },
  });
  if (existing) return existing.id;
  const created = await db.project.create({
    data: { organizationId, name: 'Marketplace Orders', slug: MARKETPLACE_PROJECT_SLUG },
  });
  return created.id;
}

async function findOrgOwner(organizationId: string): Promise<string> {
  const owner = await db.user.findFirst({
    where: { organizationId, role: 'OWNER' },
    select: { id: true },
  });
  if (!owner) {
    throw new DomainError('NOT_FOUND', 'No owner user found for organization', 404);
  }
  return owner.id;
}

export const marketplaceService = {
  async getSkuMap(organizationId: string): Promise<
    Record<string, { fileAssetId: string; productName: string; requiredMaterial: string | null }>
  > {
    const products = await db.product.findMany({
      where: { organizationId, active: true, sku: { not: null } },
      select: {
        sku: true,
        name: true,
        fileAssetId: true,
        printProfile: { select: { requiredMaterial: true } },
      },
    });

    return Object.fromEntries(
      products
        .filter((p): p is typeof p & { sku: string; fileAssetId: string } =>
          p.sku !== null && p.fileAssetId !== null,
        )
        .map((p) => [
          p.sku,
          {
            fileAssetId: p.fileAssetId,
            productName: p.name,
            requiredMaterial: p.printProfile?.requiredMaterial ?? null,
          },
        ]),
    );
  },

  async forwardOrder(args: {
    organizationId: string;
    platform: string;
    externalOrderId: string;
    sku: string;
    quantity: number;
    buyerName?: string | null;
  }): Promise<{ alreadyProcessed: boolean; jobIds: string[] }> {
    const existing = await marketplaceRepository.findOrder(
      args.organizationId,
      args.platform,
      args.externalOrderId,
    );
    if (existing) {
      return { alreadyProcessed: true, jobIds: existing.jobIds };
    }

    const product = await db.product.findFirst({
      where: { organizationId: args.organizationId, sku: args.sku, active: true },
      select: { name: true, fileAssetId: true },
    });
    if (!product?.fileAssetId) {
      throw new DomainError('UNPROCESSABLE', `SKU '${args.sku}' not found or has no file asset`, 422);
    }

    const [projectId, ownerId] = await Promise.all([
      findOrCreateMarketplaceProject(args.organizationId),
      findOrgOwner(args.organizationId),
    ]);

    const title = `${product.name} — ${args.platform} #${args.externalOrderId}`;
    const jobIds: string[] = [];

    for (let i = 0; i < args.quantity; i++) {
      const result = await jobService.create({
        organizationId: args.organizationId,
        actorUserId: ownerId,
        input: {
          organizationId: args.organizationId,
          projectId,
          fileAssetId: product.fileAssetId,
          createdById: ownerId,
          title,
          quantity: 1,
          priority: 'NORMAL',
          status: 'DRAFT',
          printerId: null,
          requiresAms: false,
        },
      });
      jobIds.push(result.job.id);
    }

    await marketplaceRepository.createOrder({
      organizationId: args.organizationId,
      platform: args.platform,
      externalOrderId: args.externalOrderId,
      sku: args.sku,
      quantity: args.quantity,
      jobIds,
    });

    return { alreadyProcessed: false, jobIds };
  },

  async listOrders(args: {
    organizationId: string;
    platform?: string;
    page: number;
    pageSize: number;
    skip: number;
    take: number;
  }) {
    const { items, total } = await marketplaceRepository.listOrders({
      organizationId: args.organizationId,
      ...(args.platform ? { platform: args.platform } : {}),
      skip: args.skip,
      take: args.take,
    });

    return {
      items: items.map((o) => ({
        id: o.id,
        platform: o.platform,
        externalOrderId: o.externalOrderId,
        sku: o.sku,
        quantity: o.quantity,
        jobIds: o.jobIds,
        forwardedAt: o.forwardedAt.toISOString(),
      })),
      page: args.page,
      pageSize: args.pageSize,
      total,
    };
  },
};
```

- [ ] **Step 2: Typecheck**

```bash
pnpm typecheck
```

Expected: passes.

- [ ] **Step 3: Commit**

```bash
git add apps/web/server/services/marketplace-service.ts
git commit -m "feat(marketplace): add marketplace service (getSkuMap, forwardOrder, listOrders)"
```

---

## Task 5: API Routes

**Files:**
- Create: `apps/web/app/api/marketplace/sku-map/route.ts`
- Create: `apps/web/app/api/marketplace/orders/route.ts`

- [ ] **Step 1: Create the SKU-map route**

Create `apps/web/app/api/marketplace/sku-map/route.ts`:

```typescript
import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { assertMarketplaceAccess } from '@/lib/api/assert-marketplace-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { marketplaceService } from '@/server/services/marketplace-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    assertMarketplaceAccess(request);
    const context = await assertOrgAccess(request);
    return marketplaceService.getSkuMap(context.organizationId);
  });
}
```

- [ ] **Step 2: Create the orders route**

Create `apps/web/app/api/marketplace/orders/route.ts`:

```typescript
import { z } from 'zod';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { assertMarketplaceAccess } from '@/lib/api/assert-marketplace-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { parsePagination } from '@/lib/api/parse-pagination';
import { marketplaceService } from '@/server/services/marketplace-service';

const PLATFORMS = ['mercadolivre', 'tiktokshop', 'shopee'] as const;

const forwardOrderSchema = z.object({
  platform: z.enum(PLATFORMS),
  orderId: z.string().min(1).max(120),
  sku: z.string().min(1).max(50),
  quantity: z.number().int().positive().max(100),
  buyerName: z.string().max(120).nullable().optional(),
});

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    assertMarketplaceAccess(request);
    const context = await assertOrgAccess(request);
    const body = forwardOrderSchema.parse(await request.json());

    return marketplaceService.forwardOrder({
      organizationId: context.organizationId,
      platform: body.platform,
      externalOrderId: body.orderId,
      sku: body.sku,
      quantity: body.quantity,
      buyerName: body.buyerName,
    });
  });
}

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    assertMarketplaceAccess(request);
    const context = await assertOrgAccess(request);
    const url = new URL(request.url);
    const pagination = parsePagination(url.searchParams);
    const platformParam = url.searchParams.get('platform');
    const platform = platformParam && (PLATFORMS as readonly string[]).includes(platformParam)
      ? platformParam
      : undefined;

    return marketplaceService.listOrders({
      organizationId: context.organizationId,
      ...(platform ? { platform } : {}),
      ...pagination,
    });
  });
}
```

- [ ] **Step 3: Typecheck**

```bash
pnpm typecheck
```

Expected: passes.

- [ ] **Step 4: Manual smoke test**

Start the dev server (`pnpm dev`) and run:

```bash
# Should return 401
curl http://localhost:3000/api/marketplace/sku-map

# Should return empty map (no SKUs set yet)
curl http://localhost:3000/api/marketplace/sku-map \
  -H "x-api-key: dev-marketplace-secret-key"
```

Expected: first returns `{"success":false,"error":{"code":"UNAUTHORIZED",...}}`, second returns `{"success":true,"data":{}}`.

- [ ] **Step 5: Commit**

```bash
git add apps/web/app/api/marketplace/
git commit -m "feat(marketplace): add sku-map and orders API routes"
```

---

## Task 6: Product SKU Field — Backend

**Files:**
- Modify: `apps/web/server/services/product-service.ts`

- [ ] **Step 1: Add `sku` to `productService.create`**

Open `apps/web/server/services/product-service.ts`. Find the `create` method's input type and add `sku`:

```typescript
  async create(organizationId: string, input: {
    name: string;
    description?: string | null;
    fileName: string;
    filamentId: string;
    weightGrams: number;
    estimatedPrintHours: number;
    estimatedLaborHours: number;
    suppliesCost: number;
    packagingCost: number;
    sku?: string | null;
  }) {
```

Then in the `productRepository.create` call inside that method, add:

```typescript
      ...(input.sku !== undefined ? { sku: input.sku } : {}),
```

- [ ] **Step 2: Add `sku` to `productService.update`**

Find the `update` method's `Partial<{...}>` input type and add `sku: string | null`:

```typescript
  async update(organizationId: string, productId: string, input: Partial<{
    name: string;
    description: string | null;
    fileName: string;
    filamentId: string;
    weightGrams: number;
    estimatedPrintHours: number;
    estimatedLaborHours: number;
    suppliesCost: number;
    packagingCost: number;
    sku: string | null;
  }>) {
```

Find the `productRepository.update` call inside that method and add the `sku` spread:

```typescript
      ...(input.sku !== undefined ? { sku: input.sku } : {}),
```

- [ ] **Step 3: Typecheck**

```bash
pnpm typecheck
```

Expected: passes. If `productRepository.update` doesn't accept `sku`, open `apps/web/server/repositories/product-repository.ts`, find the `update` method's data parameter type, and add `sku?: string | null` to it.

- [ ] **Step 4: Commit**

```bash
git add apps/web/server/services/product-service.ts apps/web/server/repositories/product-repository.ts
git commit -m "feat(marketplace): add sku field to product create/update"
```

---

## Task 7: Product SKU Field — UI

**Files:**
- Modify: `apps/web/components/catalog/product-form.tsx`

- [ ] **Step 1: Add `sku` to `FormState`**

Open `apps/web/components/catalog/product-form.tsx`. Find the `FormState` type definition (or wherever form state fields are declared) and add:

```typescript
sku: string;
```

- [ ] **Step 2: Add `sku` to the initial state**

Find where the form state is initialised (either `useState({...})` or similar) and add:

```typescript
sku: product?.sku ?? '',
```

- [ ] **Step 3: Add the SKU input field to the form JSX**

Add the following field group to the form, after the `name` field:

```tsx
<div>
  <label className="label-dark">
    SKU{' '}
    <span className="text-xs text-slate-500">(ex: VASE-GEO-01)</span>
  </label>
  <input
    className="input-dark"
    value={form.sku}
    onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value.toUpperCase() }))}
    placeholder="optional — links product to marketplace orders"
    maxLength={50}
    pattern="[A-Z0-9\-]*"
  />
</div>
```

- [ ] **Step 4: Include `sku` in the submit payload**

Find the `handleSubmit` (or equivalent) function where the API call is made. Add `sku` to the payload:

```typescript
sku: form.sku.trim() || null,
```

- [ ] **Step 5: Typecheck**

```bash
pnpm typecheck
```

Expected: passes.

- [ ] **Step 6: Commit**

```bash
git add apps/web/components/catalog/product-form.tsx
git commit -m "feat(marketplace): add SKU input to product form"
```

---

## Task 8: `/marketplace` UI Page

**Files:**
- Create: `apps/web/lib/api/marketplace.ts`
- Create: `apps/web/hooks/use-marketplace-orders.ts`
- Create: `apps/web/components/marketplace/orders-table.tsx`
- Create: `apps/web/app/marketplace/page.tsx`
- Modify: `apps/web/components/layout/sidebar.tsx`

- [ ] **Step 1: Create the frontend API client**

Create `apps/web/lib/api/marketplace.ts`:

```typescript
import type { MarketplaceOrderDto, PaginatedResponse } from './types';

export async function fetchMarketplaceOrders(params: {
  platform?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<MarketplaceOrderDto>> {
  const url = new URL('/api/marketplace/orders', window.location.origin);
  if (params.platform) url.searchParams.set('platform', params.platform);
  if (params.page !== undefined) url.searchParams.set('page', String(params.page));
  if (params.pageSize !== undefined) url.searchParams.set('pageSize', String(params.pageSize));

  const res = await fetch(url.toString());
  const json = (await res.json()) as { success: boolean; data: PaginatedResponse<MarketplaceOrderDto>; error?: { message: string } };
  if (!json.success) throw new Error(json.error?.message ?? 'Failed to fetch marketplace orders');
  return json.data;
}
```

- [ ] **Step 2: Create the hook**

Create `apps/web/hooks/use-marketplace-orders.ts`:

```typescript
'use client';

import { fetchMarketplaceOrders } from '@/lib/api/marketplace';
import { useApiQuery } from './use-api-query';
import type { MarketplaceOrderDto, PaginatedResponse } from '@/lib/api/types';

export function useMarketplaceOrders(platform?: string) {
  return useApiQuery<PaginatedResponse<MarketplaceOrderDto>>(
    `marketplace-orders-${platform ?? 'all'}`,
    () => fetchMarketplaceOrders({ platform, pageSize: 50 }),
  );
}
```

- [ ] **Step 3: Create the orders table component**

Create `apps/web/components/marketplace/orders-table.tsx`:

```tsx
'use client';

import Link from 'next/link';
import type { MarketplaceOrderDto } from '@/lib/api/types';

const PLATFORM_LABELS: Record<string, string> = {
  mercadolivre: 'MercadoLivre',
  tiktokshop: 'TikTok Shop',
  shopee: 'Shopee',
};

const PLATFORM_COLORS: Record<string, string> = {
  mercadolivre: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  tiktokshop: 'bg-pink-500/10 text-pink-400 border-pink-500/20',
  shopee: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
};

interface OrdersTableProps {
  orders: MarketplaceOrderDto[];
}

export function OrdersTable({ orders }: OrdersTableProps): React.JSX.Element {
  if (orders.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-slate-500">No marketplace orders forwarded yet.</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="pb-3 pr-4">Platform</th>
            <th className="pb-3 pr-4">Order ID</th>
            <th className="pb-3 pr-4">SKU</th>
            <th className="pb-3 pr-4">Qty</th>
            <th className="pb-3 pr-4">Jobs</th>
            <th className="pb-3">Forwarded</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {orders.map((order) => (
            <tr key={order.id} className="py-3">
              <td className="py-3 pr-4">
                <span
                  className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium ${PLATFORM_COLORS[order.platform] ?? 'bg-white/10 text-white border-white/20'}`}
                >
                  {PLATFORM_LABELS[order.platform] ?? order.platform}
                </span>
              </td>
              <td className="py-3 pr-4 font-mono text-slate-400">{order.externalOrderId}</td>
              <td className="py-3 pr-4 font-mono text-white">{order.sku}</td>
              <td className="py-3 pr-4 text-slate-300">{order.quantity}</td>
              <td className="py-3 pr-4">
                <Link
                  href={`/jobs?search=${encodeURIComponent(order.externalOrderId)}`}
                  className="text-[#8ef58a] hover:underline"
                >
                  {order.jobIds.length} {order.jobIds.length === 1 ? 'job' : 'jobs'} →
                </Link>
              </td>
              <td className="py-3 text-slate-500">
                {new Date(order.forwardedAt).toLocaleString('pt-BR')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 4: Create the page**

Create `apps/web/app/marketplace/page.tsx`:

```tsx
'use client';

import { useState } from 'react';
import { useMarketplaceOrders } from '@/hooks/use-marketplace-orders';
import { OrdersTable } from '@/components/marketplace/orders-table';

const TABS = [
  { label: 'All', value: undefined },
  { label: 'MercadoLivre', value: 'mercadolivre' },
  { label: 'TikTok Shop', value: 'tiktokshop' },
  { label: 'Shopee', value: 'shopee' },
] as const;

export default function MarketplacePage(): React.JSX.Element {
  const [platform, setPlatform] = useState<string | undefined>(undefined);
  const { data, isLoading, error } = useMarketplaceOrders(platform);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Marketplace Orders</h1>
        <p className="mt-1 text-sm text-slate-400">
          Orders forwarded from marketplaces to the print queue.
        </p>
      </div>

      <div className="flex gap-1 rounded-xl border border-white/10 bg-white/[0.02] p-1">
        {TABS.map((tab) => (
          <button
            key={tab.label}
            onClick={() => setPlatform(tab.value)}
            className={`rounded-lg px-4 py-2 text-sm transition ${
              platform === tab.value
                ? 'bg-[#8ef58a] text-[#09111f] font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
        {isLoading && <p className="text-sm text-slate-400">Loading…</p>}
        {error && <p className="text-sm text-red-400">{error.message}</p>}
        {data && <OrdersTable orders={data.items} />}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Add Marketplace to the sidebar**

Open `apps/web/components/layout/sidebar.tsx`. Add `Store` to the lucide-react import:

```typescript
import {
  Activity,
  BarChart3,
  Home,
  Layers,
  LayoutGrid,
  Settings,
  ShoppingCart,
  Store,
  TimerReset,
  Wrench,
} from 'lucide-react';
```

Add the Marketplace entry to the `navigation` array, after Queue:

```typescript
  { href: '/marketplace', label: 'Marketplace', icon: Store },
```

- [ ] **Step 6: Typecheck**

```bash
pnpm typecheck
```

Expected: passes.

- [ ] **Step 7: Commit**

```bash
git add apps/web/lib/api/marketplace.ts apps/web/hooks/use-marketplace-orders.ts apps/web/components/marketplace/ apps/web/app/marketplace/ apps/web/components/layout/sidebar.tsx
git commit -m "feat(marketplace): add /marketplace UI page with platform tabs"
```

---

## Task 9: Python — `DashboardClient`

> These files live in the Python agents project, not in this repo. Navigate to that project root before executing these steps.

**Files:**
- Create: `src/clients/dashboard_client.py`
- Create: `src/utils/failed_orders.py`
- Modify: `.env.example`
- Modify: `requirements.txt`

- [ ] **Step 1: Ensure `httpx` is in requirements**

Open `requirements.txt`. If `httpx` is not listed, add:

```
httpx>=0.27.0
```

Then run:

```bash
pip install -r requirements.txt
```

- [ ] **Step 2: Create `src/clients/dashboard_client.py`**

```python
from __future__ import annotations

import httpx
from typing import Optional


class DashboardError(Exception):
    def __init__(self, status_code: int, message: str) -> None:
        self.status_code = status_code
        self.message = message
        super().__init__(f"Dashboard API error {status_code}: {message}")


class DashboardClient:
    """HTTP client for the PrinterDashBoard marketplace API."""

    def __init__(self, base_url: str, api_key: str) -> None:
        self._base = base_url.rstrip("/")
        self._headers = {
            "x-api-key": api_key,
            "Content-Type": "application/json",
        }

    def get_sku_map(self) -> dict[str, dict]:
        """
        Returns {sku: {fileAssetId, productName, requiredMaterial}} for all
        active products that have a SKU set in the dashboard.
        Call once per Order Agent run and hold in memory.
        """
        response = httpx.get(
            f"{self._base}/api/marketplace/sku-map",
            headers=self._headers,
            timeout=10.0,
        )
        if response.status_code != 200:
            raise DashboardError(response.status_code, response.text)
        data = response.json()
        if not data.get("success"):
            raise DashboardError(response.status_code, str(data.get("error")))
        return data["data"]

    def forward_order(
        self,
        platform: str,
        order_id: str,
        sku: str,
        quantity: int,
        buyer_name: Optional[str] = None,
    ) -> list[str]:
        """
        Creates print jobs for a paid order (one job per unit).
        Returns list of dashboard job IDs.
        Safe to call twice — idempotent by (platform, order_id).
        """
        payload: dict = {
            "platform": platform,
            "orderId": order_id,
            "sku": sku,
            "quantity": quantity,
        }
        if buyer_name:
            payload["buyerName"] = buyer_name

        response = httpx.post(
            f"{self._base}/api/marketplace/orders",
            headers=self._headers,
            json=payload,
            timeout=15.0,
        )
        if response.status_code != 200:
            raise DashboardError(response.status_code, response.text)
        data = response.json()
        if not data.get("success"):
            raise DashboardError(response.status_code, str(data.get("error")))
        return data["data"]["jobIds"]
```

- [ ] **Step 3: Create `src/utils/failed_orders.py`**

```python
from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Optional, TYPE_CHECKING

if TYPE_CHECKING:
    from src.clients.dashboard_client import DashboardClient

FAILED_ORDERS_PATH = "data/failed_orders.json"


def _load() -> list[dict]:
    if not os.path.exists(FAILED_ORDERS_PATH):
        return []
    with open(FAILED_ORDERS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def _save(orders: list[dict]) -> None:
    os.makedirs("data", exist_ok=True)
    with open(FAILED_ORDERS_PATH, "w", encoding="utf-8") as f:
        json.dump(orders, f, indent=2, default=str)


def append_failed_order(
    *,
    platform: str,
    order_id: str,
    sku: str,
    quantity: int,
    error: str,
    buyer_name: Optional[str] = None,
) -> None:
    """Append a failed order. Skips silently if the order_id is already in the file."""
    orders = _load()
    for existing in orders:
        if existing["platform"] == platform and existing["order_id"] == order_id:
            return
    orders.append(
        {
            "platform": platform,
            "order_id": order_id,
            "sku": sku,
            "quantity": quantity,
            "buyer_name": buyer_name,
            "error": error,
            "failed_at": datetime.now(timezone.utc).isoformat(),
            "retries": 0,
        }
    )
    _save(orders)


def retry_failed_orders(client: "DashboardClient") -> None:
    """
    Attempt to re-forward all entries in failed_orders.json.
    Successfully forwarded entries are removed. Failed entries increment retries.
    """
    orders = _load()
    if not orders:
        return

    remaining: list[dict] = []
    for order in orders:
        try:
            job_ids = client.forward_order(
                platform=order["platform"],
                order_id=order["order_id"],
                sku=order["sku"],
                quantity=order["quantity"],
                buyer_name=order.get("buyer_name"),
            )
            print(
                f"[failed_orders] Retry OK: {order['platform']} #{order['order_id']} "
                f"→ jobs {job_ids}"
            )
        except Exception as exc:  # noqa: BLE001
            order["retries"] = order.get("retries", 0) + 1
            order["last_retry_error"] = str(exc)
            remaining.append(order)
            print(
                f"[failed_orders] Retry FAIL ({order['retries']}): "
                f"{order['platform']} #{order['order_id']}: {exc}"
            )

    _save(remaining)
```

- [ ] **Step 4: Add env vars to `.env.example`**

```
# PrinterDashBoard integration
DASHBOARD_API_URL=http://localhost:3000
DASHBOARD_API_KEY=change-me-at-least-16-chars
```

- [ ] **Step 5: Verify the client can be imported**

```bash
python -c "from src.clients.dashboard_client import DashboardClient; print('OK')"
```

Expected: `OK`

- [ ] **Step 6: Commit (in Python repo)**

```bash
git add src/clients/dashboard_client.py src/utils/failed_orders.py .env.example requirements.txt
git commit -m "feat(integration): add DashboardClient and failed_orders utility"
```

---

## Task 10: Python — Order Agent Update

> Still in the Python agents project root.

**Files:**
- Modify: `src/agents/order_agent.py`

- [ ] **Step 1: Import the new dependencies at the top of `order_agent.py`**

Add to the import block:

```python
import os
from src.clients.dashboard_client import DashboardClient, DashboardError
from src.utils.failed_orders import append_failed_order, retry_failed_orders
```

- [ ] **Step 2: Instantiate `DashboardClient` inside the agent's run function**

At the top of the function that runs the Order Agent (typically `run_order_agent()` or `run()`), add:

```python
dashboard = DashboardClient(
    base_url=os.environ["DASHBOARD_API_URL"],
    api_key=os.environ["DASHBOARD_API_KEY"],
)
```

- [ ] **Step 3: Fetch the SKU map once per run**

Immediately after instantiating `dashboard`, fetch the SKU map and hold it in memory:

```python
try:
    sku_map = dashboard.get_sku_map()
    print(f"[order_agent] Loaded {len(sku_map)} SKU(s) from dashboard")
except DashboardError as exc:
    print(f"[order_agent] WARNING: Could not load SKU map ({exc}). Proceeding without forwarding.")
    sku_map = {}
```

- [ ] **Step 4: Add the retry pass before fetching new orders**

After the SKU map fetch, add:

```python
if sku_map:
    retry_failed_orders(dashboard)
```

- [ ] **Step 5: Forward each paid order to the dashboard**

Locate the loop where paid orders are processed (after triage). For each order, add the forwarding logic after any existing triage/logging code:

```python
for order in paid_orders:
    sku = order.sku  # adjust attribute name to match your Order model
    platform = order.platform.value  # 'mercadolivre' | 'tiktokshop' | 'shopee'
    order_id = order.order_id
    quantity = order.quantity
    buyer_name = getattr(order, "buyer_name", None)

    if not sku_map:
        print(f"[order_agent] Skipping forward for {platform} #{order_id}: SKU map unavailable")
        continue

    if sku not in sku_map:
        error_msg = f"SKU '{sku}' not found in dashboard product catalog"
        print(f"[order_agent] ERROR: {error_msg} — order {platform} #{order_id} added to failed_orders.json")
        append_failed_order(
            platform=platform,
            order_id=order_id,
            sku=sku,
            quantity=quantity,
            error=error_msg,
            buyer_name=buyer_name,
        )
        continue

    try:
        job_ids = dashboard.forward_order(
            platform=platform,
            order_id=order_id,
            sku=sku,
            quantity=quantity,
            buyer_name=buyer_name,
        )
        print(f"[order_agent] Forwarded {platform} #{order_id} (SKU {sku}) → jobs {job_ids}")
    except DashboardError as exc:
        print(f"[order_agent] ERROR forwarding {platform} #{order_id}: {exc} — added to failed_orders.json")
        append_failed_order(
            platform=platform,
            order_id=order_id,
            sku=sku,
            quantity=quantity,
            error=str(exc),
            buyer_name=buyer_name,
        )
```

- [ ] **Step 6: Verify the agent runs without crashing (dashboard offline is OK)**

Start the agent in isolation (without the dashboard running) and confirm it handles the SKU map failure gracefully:

```bash
python -c "
import os
os.environ['DASHBOARD_API_URL'] = 'http://localhost:9999'
os.environ['DASHBOARD_API_KEY'] = 'test'
from src.clients.dashboard_client import DashboardClient, DashboardError
c = DashboardClient('http://localhost:9999', 'test')
try:
    c.get_sku_map()
except Exception as e:
    print(f'Handled gracefully: {e}')
"
```

Expected: prints `Handled gracefully: ...` without crashing.

- [ ] **Step 7: Commit (in Python repo)**

```bash
git add src/agents/order_agent.py
git commit -m "feat(integration): update Order Agent to forward paid orders to dashboard"
```

---

## Final Verification

- [ ] Start the dashboard: `pnpm dev`
- [ ] Set a SKU on a product in the Catalog UI (e.g. `TEST-01`)
- [ ] Call `GET /api/marketplace/sku-map` — confirm the SKU appears
- [ ] Call `POST /api/marketplace/orders` with that SKU and `quantity: 2` — confirm two jobs appear in `/jobs` under project "Marketplace Orders"
- [ ] Call the same POST again — confirm `alreadyProcessed: true` and no new jobs created
- [ ] Open `/marketplace` — confirm the order appears in the All tab and in the correct platform tab
- [ ] Click the job link — confirm it navigates to `/jobs` filtered by order ID
