# File Picker & Product Simplification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Project → File → PrintProfile cascade in the product form with a simple file dropdown backed by `PRINT_FILES_DIR` on disk, removing all three dropdowns and replacing them with one `<select>` populated from a new `/api/files/scan` route.

**Architecture:** A new `GET /api/files/scan` route reads `.3mf` files from `PRINT_FILES_DIR` and returns their names and sizes. When a product is saved the server upserts a `FileAsset` from disk (SHA-256 checksum computed live), auto-creates a "Default" project per org if needed, and stores the `storageKey` (bare filename). The existing `GET /api/files/{id}/download` route is updated to stream real bytes from `PRINT_FILES_DIR/{storageKey}` instead of returning a JSON blob. `Product.printProfileId` becomes nullable throughout.

**Tech Stack:** Next.js App Router, Prisma, Node.js `fs`/`crypto`, TypeScript with `exactOptionalPropertyTypes: true`.

---

## File Map

| File | Action |
|---|---|
| `prisma/schema.prisma` | Make `printProfileId String?` on Product |
| `.env.example` | Add `PRINT_FILES_DIR` |
| `apps/web/server/services/file-service.ts` | Add `scanFiles()` and `upsertFromDisk()` |
| `apps/web/app/api/files/scan/route.ts` | **NEW** — list .3mf files from disk |
| `apps/web/app/api/files/[id]/download/route.ts` | Stream real file bytes from disk |
| `apps/web/server/mappers/product-mapper.ts` | Handle nullable `printProfile` |
| `apps/web/lib/api/types.ts` | `ProductDto` — nullable `printProfileId`/`printProfile` |
| `apps/web/server/services/product-service.ts` | Accept `fileName`, resolve → `fileAssetId`; fix `quickQueue` |
| `apps/web/app/api/products/route.ts` | POST body: `fileName` instead of `fileAssetId`+`printProfileId` |
| `apps/web/app/api/products/[id]/route.ts` | PATCH body: optional `fileName` |
| `apps/web/lib/api/products.ts` | Update `createProduct`/`updateProduct`; add `fetchScannedFiles` |
| `apps/web/hooks/use-scan-files.ts` | **NEW** — hook wrapping `/api/files/scan` |
| `apps/web/components/catalog/product-form.tsx` | Remove cascade; add file scan picker |

---

### Task 1: Schema — make `Product.printProfileId` nullable

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Edit schema**

In `prisma/schema.prisma`, find the `Product` model and change:

```prisma
  printProfileId      String
  printProfile        PrintProfile @relation(fields: [printProfileId], references: [id], onDelete: Restrict)
```

to:

```prisma
  printProfileId      String?
  printProfile        PrintProfile? @relation(fields: [printProfileId], references: [id], onDelete: Restrict)
```

- [ ] **Step 2: Create and apply migration**

```powershell
pnpm db:migrate:dev -- --name make_product_print_profile_nullable
```

Expected: Prisma creates `prisma/migrations/<timestamp>_make_product_print_profile_nullable/migration.sql` with content like:
```sql
ALTER TABLE "Product" ALTER COLUMN "printProfileId" DROP NOT NULL;
```
and applies it. Output ends with `✓ Generated Prisma Client`.

- [ ] **Step 3: Regenerate Prisma client**

```powershell
pnpm db:generate
```

Expected: `✓ Generated Prisma Client`.

- [ ] **Step 4: Commit**

```powershell
git add prisma/schema.prisma prisma/migrations/
git commit -m "feat(db): make Product.printProfileId nullable"
```

---

### Task 2: File service — scanFiles and upsertFromDisk

**Files:**
- Modify: `apps/web/server/services/file-service.ts`

Context: `fileService` lives in `apps/web/server/services/file-service.ts`. It currently exports `createUploadUrl`, `completeUpload`, and `getById`. We add two new methods. `db` is imported from `@/lib/db`. `BadRequestError` and `NotFoundError` from `@/lib/errors`.

- [ ] **Step 1: Replace `apps/web/server/services/file-service.ts` with the full updated file**

```typescript
import type { FileCompleteInput } from '@print-farm/shared';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

import { fileRepository } from '../repositories/file-repository';
import { db } from '@/lib/db';
import { BadRequestError, NotFoundError } from '@/lib/errors';

export const createUploadUrlSchema = z.object({
  organizationId: z.string().cuid(),
  projectId: z.string().cuid(),
  uploadedById: z.string().cuid().nullable().optional(),
  name: z.string().min(2).max(160),
  mimeType: z.string().min(3).max(120),
  sizeBytes: z.number().int().positive(),
});

export type CreateUploadUrlInput = z.infer<typeof createUploadUrlSchema>;

export const fileService = {
  async createUploadUrl(input: CreateUploadUrlInput) {
    const storageKey = `uploads/${input.projectId}/${randomUUID()}-${input.name}`;

    const file = await fileRepository.create({
      organizationId: input.organizationId,
      projectId: input.projectId,
      uploadedById: input.uploadedById ?? null,
      name: input.name,
      storageKey,
      checksum: 'pending',
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      sourceType: 'external-upload',
    });

    return {
      fileAssetId: file.id,
      storageKey,
      uploadUrl: `https://storage-placeholder.local/upload/${file.id}`,
    };
  },

  async completeUpload(organizationId: string, input: FileCompleteInput) {
    const file = await fileRepository.findById(organizationId, input.fileAssetId);

    if (!file) {
      throw new NotFoundError('File not found');
    }

    return fileRepository.update(file.id, {
      checksum: input.checksum,
      sizeBytes: input.sizeBytes,
    });
  },

  async getById(organizationId: string, fileAssetId: string) {
    const file = await fileRepository.findById(organizationId, fileAssetId);

    if (!file) {
      throw new NotFoundError('File not found');
    }

    return {
      ...file,
      downloadUrl: `/api/files/${file.id}/download`,
      downloadMode: 'disk',
    };
  },

  async scanFiles(): Promise<Array<{ name: string; sizeBytes: number }>> {
    const dir = process.env.PRINT_FILES_DIR;
    if (!dir) {
      console.warn('PRINT_FILES_DIR is not set — file scan returning empty list');
      return [];
    }

    let entries: string[];
    try {
      entries = await readdir(dir);
    } catch {
      console.warn(`PRINT_FILES_DIR "${dir}" is not accessible — file scan returning empty list`);
      return [];
    }

    const results: Array<{ name: string; sizeBytes: number }> = [];
    for (const entry of entries) {
      if (!entry.toLowerCase().endsWith('.3mf')) continue;
      try {
        const bytes = await readFile(path.join(dir, entry));
        results.push({ name: entry, sizeBytes: bytes.length });
      } catch {
        // Skip unreadable files
      }
    }

    return results.sort((a, b) => a.name.localeCompare(b.name));
  },

  async upsertFromDisk(organizationId: string, fileName: string): Promise<string> {
    const dir = process.env.PRINT_FILES_DIR;
    if (!dir) throw new BadRequestError('PRINT_FILES_DIR is not configured on the server');

    const filePath = path.join(dir, fileName);
    let fileBytes: Buffer;
    try {
      fileBytes = await readFile(filePath);
    } catch {
      throw new BadRequestError(`File not found in PRINT_FILES_DIR: ${fileName}`);
    }

    const checksum = createHash('sha256').update(fileBytes).digest('hex');
    const sizeBytes = fileBytes.length;

    const project = await db.project.upsert({
      where: { organizationId_slug: { organizationId, slug: 'default' } },
      create: { organizationId, name: 'Default', slug: 'default' },
      update: {},
    });

    const fileAsset = await db.fileAsset.upsert({
      where: { projectId_storageKey: { projectId: project.id, storageKey: fileName } },
      create: {
        organizationId,
        projectId: project.id,
        name: fileName,
        storageKey: fileName,
        checksum,
        mimeType: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml',
        sizeBytes,
        sourceType: 'local-disk',
      },
      update: { checksum, sizeBytes },
    });

    return fileAsset.id;
  },
};
```

- [ ] **Step 2: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```powershell
git add apps/web/server/services/file-service.ts
git commit -m "feat(files): add scanFiles and upsertFromDisk to file-service"
```

---

### Task 3: GET /api/files/scan route

**Files:**
- Create: `apps/web/app/api/files/scan/route.ts`

Context: All API routes follow the pattern `safeRouteHandler` + `assertOrgAccess`. Route is protected by session. Returns `apiSuccess(data)` wrapped JSON.

- [ ] **Step 1: Create `apps/web/app/api/files/scan/route.ts`**

```typescript
import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { fileService } from '@/server/services/file-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    await assertOrgAccess(request);
    return fileService.scanFiles();
  });
}
```

- [ ] **Step 2: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```powershell
git add apps/web/app/api/files/scan/route.ts
git commit -m "feat(api): add GET /api/files/scan route"
```

---

### Task 4: GET /api/files/{id}/download — stream real bytes from disk

**Files:**
- Modify: `apps/web/app/api/files/[id]/download/route.ts`

Context: The connector calls this route via `JobDownloader.download()` to get the .3mf file for FTPS transfer. Currently it returns a JSON blob; we replace it with the actual file bytes read from `PRINT_FILES_DIR/{fileAsset.storageKey}`.

- [ ] **Step 1: Replace `apps/web/app/api/files/[id]/download/route.ts`**

```typescript
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { fileService } from '@/server/services/file-service';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteParams): Promise<Response> {
  const context = await assertOrgAccess(request);
  const { id } = await params;
  const file = await fileService.getById(context.organizationId, id);

  const dir = process.env.PRINT_FILES_DIR;
  if (!dir) {
    return new Response('PRINT_FILES_DIR is not configured on the server', { status: 500 });
  }

  const filePath = path.join(dir, file.storageKey);
  let bytes: Buffer;
  try {
    bytes = await readFile(filePath);
  } catch {
    return new Response(`File not found on disk: ${file.storageKey}`, { status: 404 });
  }

  return new Response(bytes, {
    status: 200,
    headers: {
      'content-type': file.mimeType,
      'content-disposition': `attachment; filename="${file.name}"`,
      'content-length': String(bytes.length),
    },
  });
}
```

- [ ] **Step 2: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```powershell
git add "apps/web/app/api/files/[id]/download/route.ts"
git commit -m "feat(api): stream real .3mf bytes from PRINT_FILES_DIR in file download route"
```

---

### Task 5: Product mapper and ProductDto — handle nullable printProfile

**Files:**
- Modify: `apps/web/server/mappers/product-mapper.ts`
- Modify: `apps/web/lib/api/types.ts`

Context: After the schema migration `printProfile` is `PrintProfile | null` on the Prisma result. The mapper currently accesses `product.printProfile.id` without a null guard — that will throw at runtime. `ProductDto` in `types.ts` also needs to reflect nullability.

- [ ] **Step 1: Update `apps/web/server/mappers/product-mapper.ts`**

Replace the return object's `printProfileId` and `printProfile` fields:

```typescript
import { calculatePricing } from '@/server/lib/pricing';
import type { PricingRates } from '@/server/lib/pricing';
import type { ProductWithRelations } from '@/server/repositories/product-repository';

export function toProductDto(product: ProductWithRelations, rates: PricingRates) {
  const pricing = calculatePricing(
    {
      weightGrams: product.weightGrams,
      estimatedPrintHours: product.estimatedPrintHours,
      estimatedLaborHours: product.estimatedLaborHours,
      suppliesCost: product.suppliesCost,
      packagingCost: product.packagingCost,
    },
    { ...rates, filamentRatePerGram: product.filament.pricePerGram },
  );

  return {
    id: product.id,
    name: product.name,
    description: product.description ?? null,
    fileAssetId: product.fileAssetId,
    fileAsset: {
      id: product.fileAsset.id,
      name: product.fileAsset.name,
      mimeType: product.fileAsset.mimeType,
      sizeBytes: product.fileAsset.sizeBytes,
    },
    printProfileId: product.printProfileId,
    printProfile: product.printProfile
      ? {
          id: product.printProfile.id,
          name: product.printProfile.name,
          layerHeightMm: product.printProfile.layerHeightMm,
          requiredMaterial: product.printProfile.requiredMaterial ?? null,
        }
      : null,
    weightGrams: product.weightGrams,
    estimatedPrintHours: product.estimatedPrintHours,
    estimatedLaborHours: product.estimatedLaborHours,
    suppliesCost: product.suppliesCost,
    packagingCost: product.packagingCost,
    filamentId: product.filamentId,
    filament: {
      id: product.filament.id,
      name: product.filament.name,
      brand: product.filament.brand,
      material: product.filament.material,
      colorHex: product.filament.colorHex,
      pricePerGram: product.filament.pricePerGram,
    },
    active: product.active,
    pricing,
  };
}
```

- [ ] **Step 2: Update `ProductDto` in `apps/web/lib/api/types.ts`**

Find the `ProductDto` interface and replace it:

```typescript
export interface ProductDto {
  id: string;
  name: string;
  description: string | null;
  fileAssetId: string;
  fileAsset: { id: string; name: string; mimeType: string; sizeBytes: number };
  printProfileId: string | null;
  printProfile: { id: string; name: string; layerHeightMm: number; requiredMaterial: string | null } | null;
  weightGrams: number;
  estimatedPrintHours: number;
  estimatedLaborHours: number;
  suppliesCost: number;
  packagingCost: number;
  filamentId: string;
  filament: {
    id: string;
    name: string;
    brand: string;
    material: string;
    colorHex: string;
    pricePerGram: number;
  };
  active: boolean;
  pricing: PricingBreakdownDto;
}
```

- [ ] **Step 3: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors. (There may be errors in product-service.ts about `printProfile` — those are fixed in Task 6.)

- [ ] **Step 4: Commit**

```powershell
git add apps/web/server/mappers/product-mapper.ts apps/web/lib/api/types.ts
git commit -m "feat(products): make printProfile nullable in mapper and ProductDto"
```

---

### Task 6: Product service — accept fileName, resolve to fileAssetId; fix quickQueue

**Files:**
- Modify: `apps/web/server/services/product-service.ts`

Context: The `create` method currently takes `fileAssetId: string` and `printProfileId: string`. We change it to take `fileName: string` and call `fileService.upsertFromDisk` to resolve the ID. The `update` method gets an optional `fileName` too. The `quickQueue` method accesses `product.printProfile.requiredMaterial` etc — it must use optional chaining now that `printProfile` is nullable.

- [ ] **Step 1: Replace `apps/web/server/services/product-service.ts`**

```typescript
import type { QueuePriority } from '@prisma/client';

import { toProductDto } from '../mappers/product-mapper';
import { productRepository } from '../repositories/product-repository';
import { pricingConfigService } from './pricing-config-service';
import { dispatchService } from './dispatch-service';
import { jobService } from './job-service';
import { fileService } from './file-service';
import { NotFoundError } from '@/lib/errors';

export const productService = {
  async list(args: { organizationId: string; page: number; pageSize: number; skip: number; take: number }) {
    const rates = await pricingConfigService.getRates(args.organizationId);
    const [items, total] = await Promise.all([
      productRepository.findMany({ organizationId: args.organizationId, skip: args.skip, take: args.take }),
      productRepository.count(args.organizationId),
    ]);

    return {
      items: items.map((p) => toProductDto(p, rates)),
      page: args.page,
      pageSize: args.pageSize,
      total,
    };
  },

  async getById(organizationId: string, productId: string) {
    const [product, rates] = await Promise.all([
      productRepository.findById(organizationId, productId),
      pricingConfigService.getRates(organizationId),
    ]);

    if (!product) throw new NotFoundError('Product not found');
    return toProductDto(product, rates);
  },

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
  }) {
    const fileAssetId = await fileService.upsertFromDisk(organizationId, input.fileName);
    const rates = await pricingConfigService.getRates(organizationId);
    const product = await productRepository.create({
      organizationId,
      name: input.name,
      ...(input.description !== undefined ? { description: input.description } : {}),
      fileAssetId,
      filamentId: input.filamentId,
      weightGrams: input.weightGrams,
      estimatedPrintHours: input.estimatedPrintHours,
      estimatedLaborHours: input.estimatedLaborHours,
      suppliesCost: input.suppliesCost,
      packagingCost: input.packagingCost,
    });
    return toProductDto(product, rates);
  },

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
  }>) {
    await this.getById(organizationId, productId);
    const rates = await pricingConfigService.getRates(organizationId);

    const fileAssetId = input.fileName
      ? await fileService.upsertFromDisk(organizationId, input.fileName)
      : undefined;

    const product = await productRepository.update(productId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(fileAssetId !== undefined ? { fileAssetId } : {}),
      ...(input.filamentId !== undefined ? { filamentId: input.filamentId } : {}),
      ...(input.weightGrams !== undefined ? { weightGrams: input.weightGrams } : {}),
      ...(input.estimatedPrintHours !== undefined ? { estimatedPrintHours: input.estimatedPrintHours } : {}),
      ...(input.estimatedLaborHours !== undefined ? { estimatedLaborHours: input.estimatedLaborHours } : {}),
      ...(input.suppliesCost !== undefined ? { suppliesCost: input.suppliesCost } : {}),
      ...(input.packagingCost !== undefined ? { packagingCost: input.packagingCost } : {}),
    });
    return toProductDto(product, rates);
  },

  async softDelete(organizationId: string, productId: string) {
    await this.getById(organizationId, productId);
    await productRepository.softDelete(productId);
  },

  async quickQueue(args: {
    organizationId: string;
    actorUserId: string;
    productId: string;
    quantity: number;
    priority: QueuePriority;
    printerId?: string | null;
  }) {
    const product = await productRepository.findById(args.organizationId, args.productId);
    if (!product) throw new NotFoundError('Product not found');

    const { job } = await jobService.create({
      organizationId: args.organizationId,
      actorUserId: args.actorUserId,
      input: {
        organizationId: args.organizationId,
        status: 'DRAFT' as const,
        projectId: product.fileAsset.projectId,
        fileAssetId: product.fileAssetId,
        ...(product.printProfileId ? { printProfileId: product.printProfileId } : {}),
        createdById: args.actorUserId,
        title: product.name,
        quantity: args.quantity,
        priority: args.priority,
        ...(args.printerId !== undefined ? { printerId: args.printerId } : {}),
        ...(product.printProfile?.requiredMaterial ? { requiredMaterial: product.printProfile.requiredMaterial } : {}),
        requiresAms: product.printProfile?.requiresAms ?? false,
        ...(product.printProfile?.requiredNozzleMm ? { requiredNozzleMm: product.printProfile.requiredNozzleMm } : {}),
      },
    });

    await dispatchService.dispatchJob({
      organizationId: args.organizationId,
      jobId: job.id,
      actorUserId: args.actorUserId,
    });

    return job;
  },
};
```

- [ ] **Step 2: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```powershell
git add apps/web/server/services/product-service.ts
git commit -m "feat(products): accept fileName in product service, resolve to fileAssetId via upsertFromDisk"
```

---

### Task 7: Product API routes — fileName replaces fileAssetId + printProfileId

**Files:**
- Modify: `apps/web/app/api/products/route.ts`
- Modify: `apps/web/app/api/products/[id]/route.ts`

- [ ] **Step 1: Replace `apps/web/app/api/products/route.ts`**

```typescript
import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { parsePagination } from '@/lib/api/parse-pagination';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { productService } from '@/server/services/product-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const pagination = parsePagination(new URL(request.url).searchParams);
    return productService.list({
      organizationId: context.organizationId,
      page: pagination.page,
      pageSize: pagination.pageSize,
      skip: pagination.skip,
      take: pagination.take,
    });
  });
}

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const body = (await request.json()) as {
      name: string;
      description?: string | null;
      fileName: string;
      filamentId: string;
      weightGrams: number;
      estimatedPrintHours: number;
      estimatedLaborHours: number;
      suppliesCost: number;
      packagingCost: number;
    };
    return productService.create(context.organizationId, body);
  });
}
```

- [ ] **Step 2: Update PATCH body type in `apps/web/app/api/products/[id]/route.ts`**

The PATCH handler passes the body directly to `productService.update`. Change the type cast:

```typescript
const body = (await request.json()) as Parameters<typeof productService.update>[2];
```

This line already uses `Parameters<typeof productService.update>[2]` which will automatically pick up the new `fileName?: string` signature from the service. No change needed if this pattern is already in place — verify by typechecking.

- [ ] **Step 3: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 4: Commit**

```powershell
git add apps/web/app/api/products/route.ts "apps/web/app/api/products/[id]/route.ts"
git commit -m "feat(api): product POST/PATCH accept fileName instead of fileAssetId+printProfileId"
```

---

### Task 8: API client + hook — fetchScannedFiles and use-scan-files

**Files:**
- Modify: `apps/web/lib/api/products.ts`
- Create: `apps/web/hooks/use-scan-files.ts`

- [ ] **Step 1: Update `apps/web/lib/api/products.ts`**

Replace the file with:

```typescript
import type { ProductDto, PaginatedResponse } from './types';
import { apiClient } from './client';

export function fetchProducts(params?: { page?: number; pageSize?: number }) {
  return apiClient.get<PaginatedResponse<ProductDto>>('/api/products', params);
}

export function fetchProduct(id: string) {
  return apiClient.get<ProductDto>(`/api/products/${id}`);
}

export function fetchScannedFiles() {
  return apiClient.get<Array<{ name: string; sizeBytes: number }>>('/api/files/scan');
}

export function createProduct(body: {
  name: string;
  description?: string | null;
  fileName: string;
  filamentId: string;
  weightGrams: number;
  estimatedPrintHours: number;
  estimatedLaborHours: number;
  suppliesCost: number;
  packagingCost: number;
}) {
  return apiClient.post<ProductDto>('/api/products', body);
}

export function updateProduct(id: string, body: Partial<Parameters<typeof createProduct>[0]>) {
  return apiClient.patch<ProductDto>(`/api/products/${id}`, body);
}

export function deleteProduct(id: string) {
  return apiClient.delete<void>(`/api/products/${id}`);
}

export function queueProduct(id: string, body: { quantity: number; priority: string; printerId?: string | null }) {
  return apiClient.post<{ id: string }>(`/api/products/${id}/queue`, body);
}
```

- [ ] **Step 2: Create `apps/web/hooks/use-scan-files.ts`**

```typescript
'use client';
import { fetchScannedFiles } from '@/lib/api/products';
import { useApiQuery } from './use-api-query';

export function useScannedFiles() {
  return useApiQuery<Array<{ name: string; sizeBytes: number }>>(
    'scanned-files',
    () => fetchScannedFiles(),
  );
}
```

- [ ] **Step 3: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 4: Commit**

```powershell
git add apps/web/lib/api/products.ts apps/web/hooks/use-scan-files.ts
git commit -m "feat(catalog): add fetchScannedFiles API function and useScannedFiles hook"
```

---

### Task 9: Product form — replace cascade with file scan picker

**Files:**
- Modify: `apps/web/components/catalog/product-form.tsx`

Context: The current form has three dropdowns in "Print configuration": Project, File, and Print profile — each dependent on the previous. We replace all three with one `<select>` populated from `useScannedFiles`. The `FormState` loses `projectId`, `fileAssetId`, `printProfileId` and gains `fileName`. The submit payload sends `fileName` directly. `isValid` no longer requires `printProfileId`.

The form also imports `useProjects`, `useProjectFiles`, `usePrintProfiles` — all three are removed.

- [ ] **Step 1: Replace `apps/web/components/catalog/product-form.tsx`**

```typescript
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { PricingBreakdown } from './pricing-breakdown';
import { usePricingConfig } from '@/hooks/use-pricing-config';
import { useFilaments } from '@/hooks/use-filaments';
import { useScannedFiles } from '@/hooks/use-scan-files';
import { createProduct, updateProduct } from '@/lib/api/products';
import { calculatePricingClient } from '@/lib/pricing-client';
import type { ProductDto } from '@/lib/api/types';

interface FormState {
  name: string;
  description: string;
  fileName: string;
  filamentId: string;
  weightGrams: string;
  estimatedPrintHours: string;
  estimatedLaborHours: string;
  suppliesCost: string;
  packagingCost: string;
}

const EMPTY: FormState = {
  name: '',
  description: '',
  fileName: '',
  filamentId: '',
  weightGrams: '',
  estimatedPrintHours: '',
  estimatedLaborHours: '',
  suppliesCost: '0',
  packagingCost: '0',
};

function productToFormState(product: ProductDto): FormState {
  return {
    name: product.name,
    description: product.description ?? '',
    fileName: product.fileAsset.name,
    filamentId: product.filamentId,
    weightGrams: String(product.weightGrams),
    estimatedPrintHours: String(product.estimatedPrintHours),
    estimatedLaborHours: String(product.estimatedLaborHours),
    suppliesCost: String(product.suppliesCost),
    packagingCost: String(product.packagingCost),
  };
}

export function ProductForm({ existing }: { existing?: ProductDto }): React.JSX.Element {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(existing ? productToFormState(existing) : EMPTY);
  const [isPending, setIsPending] = useState(false);

  const scannedFiles = useScannedFiles();
  const pricingConfig = usePricingConfig();
  const filaments = useFilaments({ page: 1, pageSize: 100 });

  function set(field: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  const numericCosts = {
    weightGrams: parseFloat(form.weightGrams) || 0,
    estimatedPrintHours: parseFloat(form.estimatedPrintHours) || 0,
    estimatedLaborHours: parseFloat(form.estimatedLaborHours) || 0,
    suppliesCost: parseFloat(form.suppliesCost) || 0,
    packagingCost: parseFloat(form.packagingCost) || 0,
  };

  const liveRates = pricingConfig.data ?? {
    filamentRatePerGram: 0.11, electricityRatePerHour: 0.113,
    printerDepreciationPerHour: 0.58, laborRatePerHour: 5.0,
    finalMultiplier: 1.10, suggestedMultiplier: 2.30, marketplaceMultiplier: 1.36,
  };

  const selectedFilament = filaments.data?.items.find((f) => f.id === form.filamentId);
  const livePricing = calculatePricingClient(numericCosts, liveRates, selectedFilament?.pricePerGram);

  async function handleSubmit() {
    setIsPending(true);
    try {
      const payload = {
        name: form.name,
        description: form.description || null,
        fileName: form.fileName,
        filamentId: form.filamentId,
        ...numericCosts,
      };
      if (existing) {
        await updateProduct(existing.id, payload);
      } else {
        await createProduct(payload);
      }
      router.push('/catalog');
    } finally {
      setIsPending(false);
    }
  }

  const isValid = form.name && form.fileName && form.filamentId && numericCosts.weightGrams > 0;

  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <Section title="Basic info">
          <Field label="Name">
            <input value={form.name} onChange={(e) => set('name', e.target.value)}
              className="input-dark" placeholder="e.g. Demogorgon 480g" />
          </Field>
          <Field label="Description (optional)">
            <textarea value={form.description} onChange={(e) => set('description', e.target.value)}
              rows={2} className="input-dark resize-none" placeholder="Short description…" />
          </Field>
        </Section>

        <Section title="Print configuration">
          <Field label="File (.3mf) *">
            <select value={form.fileName} onChange={(e) => set('fileName', e.target.value)} className="input-dark">
              <option value="">Select file…</option>
              {(scannedFiles.data ?? []).map((f) => (
                <option key={f.name} value={f.name}>
                  {f.name} ({(f.sizeBytes / 1_048_576).toFixed(1)} MB)
                </option>
              ))}
            </select>
            {scannedFiles.data?.length === 0 && (
              <p className="mt-1 text-xs text-amber-400">
                No .3mf files found. Place files in PRINT_FILES_DIR on the server.
              </p>
            )}
          </Field>
          <Field label="Filament *">
            <select value={form.filamentId} onChange={(e) => set('filamentId', e.target.value)} className="input-dark" required>
              <option value="">Select filament…</option>
              {filaments.data?.items.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.brand} {f.name} — {f.material} · R$ {f.pricePerGram.toFixed(3)}/g
                </option>
              ))}
            </select>
          </Field>
        </Section>

        <Section title="Physical specs">
          <div className="grid grid-cols-3 gap-4">
            <Field label="Weight (g)">
              <input type="number" min={0} value={form.weightGrams} onChange={(e) => set('weightGrams', e.target.value)} className="input-dark" />
            </Field>
            <Field label="Print time (h)">
              <input type="number" min={0} step={0.1} value={form.estimatedPrintHours} onChange={(e) => set('estimatedPrintHours', e.target.value)} className="input-dark" />
            </Field>
            <Field label="Labor time (h)">
              <input type="number" min={0} step={0.1} value={form.estimatedLaborHours} onChange={(e) => set('estimatedLaborHours', e.target.value)} className="input-dark" />
            </Field>
          </div>
        </Section>

        <Section title="Fixed costs (R$)">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Supplies (insumos)">
              <input type="number" min={0} step={0.01} value={form.suppliesCost} onChange={(e) => set('suppliesCost', e.target.value)} className="input-dark" />
            </Field>
            <Field label="Packaging (embalagem)">
              <input type="number" min={0} step={0.01} value={form.packagingCost} onChange={(e) => set('packagingCost', e.target.value)} className="input-dark" />
            </Field>
          </div>
        </Section>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={!isValid || isPending}
          className="rounded-2xl bg-[#8ef58a] px-6 py-3 text-sm font-semibold text-[#09111f] disabled:opacity-40"
        >
          {isPending ? 'Saving…' : existing ? 'Save changes' : 'Create product'}
        </button>
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
        <p className="mb-4 text-xs uppercase tracking-[0.18em] text-slate-500">Live pricing preview</p>
        <PricingBreakdown pricing={livePricing} />
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
      <h3 className="mb-5 text-sm font-semibold text-white">{title}</h3>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs uppercase tracking-[0.18em] text-slate-500">{label}</label>
      {children}
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Add PRINT_FILES_DIR to .env.example**

Append to `.env.example`:

```
PRINT_FILES_DIR="/absolute/path/to/3mf-files"
```

- [ ] **Step 4: Commit**

```powershell
git add apps/web/components/catalog/product-form.tsx .env.example
git commit -m "feat(catalog): replace cascade picker with file scan dropdown in product form"
```

---

### Task 10: Typecheck full build and final verification

- [ ] **Step 1: Full typecheck**

```powershell
pnpm typecheck
```

Expected: zero TypeScript errors across all workspaces.

- [ ] **Step 2: Verify scan route works (manual)**

Set `PRINT_FILES_DIR` in `.env` to a local folder containing at least one `.3mf` file, start the dev server (`pnpm dev`), and open `http://localhost:3000/api/files/scan` in the browser (after logging in). Expected response:

```json
{ "success": true, "data": [{ "name": "example.3mf", "sizeBytes": 1234567 }] }
```

- [ ] **Step 3: Verify product form (manual)**

Navigate to `/catalog/new`. The "Print configuration" section should show one `<select>` for file and one for filament — no Project or Print Profile dropdowns.

- [ ] **Step 4: Final commit if any loose files**

```powershell
git status
# commit any remaining unstaged files
```
