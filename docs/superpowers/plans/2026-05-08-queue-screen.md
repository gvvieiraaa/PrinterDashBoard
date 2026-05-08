# Queue Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the existing queue page with the approved dark industrial design — unified table with filter pills, agent-first interaction model, drag-and-drop reordering, and a slide-over detail panel.

**Architecture:** The backend already exposes list/reorder/auto-assign. Three additions: a `source` field on `QueueEntry` (to distinguish agent vs manual assignments), PATCH/DELETE endpoints for individual entries, and a complete frontend rewrite with two new components (`QueueTable`, `QueueEntrySlideOver`) that replace the old board/list/filters. All entries are fetched unfiltered so pill counts stay accurate client-side without extra API calls.

**Tech Stack:** Next.js 15 App Router (client components), Prisma + PostgreSQL, Tailwind CSS (dark design system tokens), Lucide icons, `@print-farm/shared` Zod schemas.

---

### Task 1: Add `source` field to QueueEntry schema

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Add enum and field**

In `prisma/schema.prisma`, add the enum before `model QueueEntry`:

```prisma
enum QueueEntrySource {
  MANUAL
  AUTO_ASSIGN
}
```

Inside `model QueueEntry`, add after the `cancelledAt` line:

```prisma
source    QueueEntrySource  @default(MANUAL)
```

- [ ] **Step 2: Create and apply migration**

```bash
pnpm db:migrate:dev
```

When prompted for a migration name enter: `add_queue_entry_source`

- [ ] **Step 3: Regenerate Prisma client**

```bash
pnpm db:generate
```

- [ ] **Step 4: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "chore(db): add source field to QueueEntry"
```

---

### Task 2: Add `patchQueueEntrySchema` to shared package

**Files:**
- Modify: `packages/shared/src/schemas/queue.ts`

- [ ] **Step 1: Append schema and type at end of file**

```typescript
export const patchQueueEntrySchema = z.object({
  priority: queuePriorityValueSchema.optional(),
  printerId: z.string().cuid().nullable().optional(),
});

export type PatchQueueEntryInput = z.infer<typeof patchQueueEntrySchema>;
```

- [ ] **Step 2: Build and typecheck**

```bash
pnpm --filter @print-farm/shared build && pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add packages/shared/src/schemas/queue.ts
git commit -m "feat(shared): add patchQueueEntrySchema"
```

---

### Task 3: Backend — repository + service additions

**Files:**
- Modify: `apps/web/server/repositories/queue-repository.ts`
- Modify: `apps/web/server/services/queue-service.ts`

- [ ] **Step 1: Add `cancelEntry` to `queueRepository`**

In `apps/web/server/repositories/queue-repository.ts`, add inside the `queueRepository` object (after the `lock` method):

```typescript
cancelEntry(queueEntryId: string) {
  return db.queueEntry.update({
    where: { id: queueEntryId },
    data: { cancelledAt: new Date() },
  });
},
```

- [ ] **Step 2: Add `updateEntry` method to `queueService`**

In `apps/web/server/services/queue-service.ts`, add after the `reorder` method:

```typescript
async updateEntry(args: {
  organizationId: string;
  queueEntryId: string;
  actorUserId?: string | null;
  data: { priority?: QueuePriority; printerId?: string | null };
}) {
  const entry = await queueRepository.findById(args.queueEntryId);

  if (!entry || entry.organizationId !== args.organizationId) {
    throw new NotFoundError('Queue entry not found');
  }

  const updated = await queueRepository.update(args.queueEntryId, {
    ...('priority' in args.data ? { priority: args.data.priority } : {}),
    ...('printerId' in args.data
      ? { printerId: args.data.printerId, source: 'MANUAL' }
      : {}),
  });

  await auditLogService.create({
    organizationId: args.organizationId,
    userId: args.actorUserId,
    action: 'queue.entry.updated',
    resourceType: 'queue',
    resourceId: args.queueEntryId,
    metadata: args.data,
  });

  return toQueueEntryDto(updated);
},
```

- [ ] **Step 3: Add `cancelEntry` method to `queueService`**

Add after `updateEntry`:

```typescript
async cancelEntry(args: {
  organizationId: string;
  queueEntryId: string;
  actorUserId?: string | null;
}) {
  const entry = await queueRepository.findById(args.queueEntryId);

  if (!entry || entry.organizationId !== args.organizationId) {
    throw new NotFoundError('Queue entry not found');
  }

  await queueRepository.cancelEntry(args.queueEntryId);

  await auditLogService.create({
    organizationId: args.organizationId,
    userId: args.actorUserId,
    action: 'queue.entry.cancelled',
    resourceType: 'queue',
    resourceId: args.queueEntryId,
    metadata: {},
  });

  return { success: true };
},
```

- [ ] **Step 4: Update `autoAssign` to set `source: 'AUTO_ASSIGN'`**

In the `autoAssign` method, find the `queueRepository.update` call and add `source`:

```typescript
await queueRepository.update(entry.id, {
  printerId: printer.id,
  queueLabel: `${printer.name} local queue`,
  source: 'AUTO_ASSIGN',
});
```

- [ ] **Step 5: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add apps/web/server/repositories/queue-repository.ts apps/web/server/services/queue-service.ts
git commit -m "feat(api): add updateEntry and cancelEntry to queue service"
```

---

### Task 4: Mapper + DTO type — expose `source`

**Files:**
- Modify: `apps/web/server/mappers/queue-mapper.ts`
- Modify: `apps/web/lib/api/types.ts`

- [ ] **Step 1: Update `toQueueEntryDto` parameter and return**

Replace the full contents of `apps/web/server/mappers/queue-mapper.ts`:

```typescript
export function toQueueEntryDto(entry: {
  id: string;
  position: number;
  priority: string;
  source: string;
  printerId: string | null;
  queueLabel: string;
  notes?: string | null;
  lockedAt?: Date | null;
  lockExpiresAt?: Date | null;
  dispatchedAt?: Date | null;
  printer?: {
    id: string;
    name: string;
    status: string;
  } | null;
  lockedByConnector?: {
    id: string;
    name: string;
    status: string;
  } | null;
  job?: {
    id: string;
    title: string;
    status: string;
    priority: string;
    requiredMaterial?: string | null;
    project?: {
      id: string;
      name: string;
    } | null;
    printer?: {
      id: string;
      name: string;
    } | null;
  };
}) {
  return {
    id: entry.id,
    position: entry.position,
    priority: entry.priority,
    source: entry.source,
    printerId: entry.printerId,
    queueLabel: entry.queueLabel,
    notes: entry.notes ?? null,
    lockedAt: entry.lockedAt ?? null,
    lockExpiresAt: entry.lockExpiresAt ?? null,
    dispatchedAt: entry.dispatchedAt ?? null,
    printer: entry.printer ?? null,
    lockedByConnector: entry.lockedByConnector ?? null,
    job: entry.job ?? null,
  };
}
```

- [ ] **Step 2: Add `source` to `QueueEntrySummaryDto`**

In `apps/web/lib/api/types.ts`, in `QueueEntrySummaryDto`, add after `id`:

```typescript
source: 'MANUAL' | 'AUTO_ASSIGN';
```

- [ ] **Step 3: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/server/mappers/queue-mapper.ts apps/web/lib/api/types.ts
git commit -m "feat(api): expose source on QueueEntrySummaryDto"
```

---

### Task 5: New API route — `PATCH` + `DELETE /api/queue/[id]`

**Files:**
- Create: `apps/web/app/api/queue/[id]/route.ts`

- [ ] **Step 1: Create route file**

```typescript
import { patchQueueEntrySchema } from '@print-farm/shared';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { queueService } from '@/server/services/queue-service';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;
    const input = patchQueueEntrySchema.parse(await request.json());

    return queueService.updateEntry({
      organizationId: context.organizationId,
      queueEntryId: id,
      actorUserId: context.userId,
      data: input,
    });
  });
}

export async function DELETE(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;

    return queueService.cancelEntry({
      organizationId: context.organizationId,
      queueEntryId: id,
      actorUserId: context.userId,
    });
  });
}
```

- [ ] **Step 2: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/app/api/queue/[id]/route.ts
git commit -m "feat(api): add PATCH and DELETE for individual queue entries"
```

---

### Task 6: API client + hook — update and cancel

**Files:**
- Modify: `apps/web/lib/api/client.ts`
- Modify: `apps/web/lib/api/queue.ts`
- Modify: `apps/web/hooks/use-queue.ts`

- [ ] **Step 1: Add `delete` method to `apiClient`**

In `apps/web/lib/api/client.ts`, add inside the `apiClient` object after `patch`:

```typescript
delete<T>(path: string) {
  return request<T>(path, { method: 'DELETE' });
},
```

- [ ] **Step 2: Add `updateQueueEntry` and `cancelQueueEntry` to queue API module**

In `apps/web/lib/api/queue.ts`, update the import at the top:

```typescript
import type { PatchQueueEntryInput, QueuePriority, ReorderQueueInput } from '@print-farm/shared';
```

Then add at the end of the file:

```typescript
export function updateQueueEntry(id: string, data: PatchQueueEntryInput) {
  return apiClient.patch<QueueEntrySummaryDto>(`/api/queue/${id}`, data);
}

export function cancelQueueEntry(id: string) {
  return apiClient.delete<{ success: boolean }>(`/api/queue/${id}`);
}
```

- [ ] **Step 3: Add `update` and `cancel` to `useQueue`**

Replace the full contents of `apps/web/hooks/use-queue.ts`:

```typescript
'use client';

import { useMemo } from 'react';

import {
  autoAssignQueue,
  cancelQueueEntry,
  fetchQueue,
  reorderQueue,
  updateQueueEntry,
  type QueueListParams,
} from '@/lib/api/queue';
import type { PaginatedResponse, QueueEntrySummaryDto } from '@/lib/api/types';
import type { PatchQueueEntryInput, ReorderQueueInput } from '@print-farm/shared';

import { useApiQuery } from './use-api-query';

export function useQueue(params: QueueListParams) {
  const key = useMemo(() => JSON.stringify(params), [params]);
  const query = useApiQuery<PaginatedResponse<QueueEntrySummaryDto>>(key, () => fetchQueue(params));

  return useMemo(
    () => ({
      ...query,
      reorder: async (input: ReorderQueueInput) => {
        await reorderQueue(input);
        await query.refetch();
      },
      autoAssign: async () => {
        await autoAssignQueue();
        await query.refetch();
      },
      update: async (id: string, data: PatchQueueEntryInput) => {
        await updateQueueEntry(id, data);
        await query.refetch();
      },
      cancel: async (id: string) => {
        await cancelQueueEntry(id);
        await query.refetch();
      },
    }),
    [query],
  );
}
```

- [ ] **Step 4: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/lib/api/client.ts apps/web/lib/api/queue.ts apps/web/hooks/use-queue.ts
git commit -m "feat(client): add update and cancel for queue entries"
```

---

### Task 7: `QueueEntrySlideOver` component

**Files:**
- Create: `apps/web/components/queue/queue-entry-slide-over.tsx`

- [ ] **Step 1: Create the component**

```tsx
'use client';

import { X } from 'lucide-react';
import { useState } from 'react';

import type { PatchQueueEntryInput } from '@print-farm/shared';

import type { PrinterSummaryDto, QueueEntrySummaryDto } from '@/lib/api/types';

type QueuePriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

function deriveStatus(entry: QueueEntrySummaryDto): 'locked' | 'dispatching' | 'waiting' {
  if (entry.dispatchedAt) return 'dispatching';
  if (entry.lockedAt && entry.lockExpiresAt && new Date(entry.lockExpiresAt) > new Date()) {
    return 'locked';
  }
  return 'waiting';
}

const STATUS_LABEL: Record<string, string> = {
  locked: 'Locked',
  dispatching: 'Despachando',
  waiting: 'Aguardando',
};

const STATUS_CLASSES: Record<string, string> = {
  locked: 'text-[#a371f7] bg-[rgba(163,113,247,0.1)] border-[#a371f7]',
  dispatching: 'text-[#388bfd] bg-[rgba(56,139,253,0.1)] border-[#388bfd]',
  waiting: 'text-[#d29922] bg-[rgba(210,153,34,0.1)] border-[#d29922]',
};

const PRIORITY_LABELS: Record<QueuePriority, string> = {
  LOW: 'Baixa',
  NORMAL: 'Média',
  HIGH: 'Alta',
  URGENT: 'Urgente',
};

const PRIORITY_ACTIVE_CLASSES: Record<QueuePriority, string> = {
  LOW: 'border-[#484f58] bg-[rgba(72,79,88,0.15)] text-[#8b949e]',
  NORMAL: 'border-[#d29922] bg-[rgba(210,153,34,0.1)] text-[#d29922]',
  HIGH: 'border-[#f85149] bg-[rgba(248,81,73,0.1)] text-[#f85149]',
  URGENT: 'border-[#f85149] bg-[rgba(248,81,73,0.15)] text-[#f85149]',
};

export function QueueEntrySlideOver({
  entry,
  printers,
  onClose,
  onUpdate,
  onCancel,
  onBumpToTop,
}: {
  entry: QueueEntrySummaryDto;
  printers: PrinterSummaryDto[];
  onClose: () => void;
  onUpdate: (id: string, data: PatchQueueEntryInput) => Promise<void>;
  onCancel: (id: string) => Promise<void>;
  onBumpToTop: (entryId: string) => void;
}): React.JSX.Element {
  const [editingPrinter, setEditingPrinter] = useState(false);
  const status = deriveStatus(entry);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/45" onClick={onClose} />

      <div className="fixed inset-y-0 right-0 z-50 flex w-[360px] flex-col overflow-y-auto border-l border-[#30363d] bg-[#161b22]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[#30363d] bg-[#161b22] p-4">
          <div>
            <p className="text-[14px] font-semibold text-[#e6edf3]">
              {entry.job?.title ?? 'Item de fila'}
            </p>
            <div className="mt-1 flex items-center gap-2 text-[12px] text-[#8b949e]">
              <span>{entry.job?.project?.name ?? '—'}</span>
              {entry.source === 'MANUAL' && entry.printerId ? (
                <span className="rounded-[3px] border border-[rgba(210,153,34,0.35)] bg-[rgba(210,153,34,0.1)] px-[5px] py-[1px] text-[9px] text-[#d29922]">
                  manual
                </span>
              ) : null}
              {entry.source === 'AUTO_ASSIGN' ? (
                <span className="rounded-[3px] border border-[rgba(163,113,247,0.35)] bg-[rgba(163,113,247,0.1)] px-[5px] py-[1px] text-[9px] text-[#a371f7]">
                  agente
                </span>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            className="text-[#484f58] transition hover:text-[#8b949e]"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-5 p-4">
          {/* Info */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.5px] text-[#484f58]">
              Informações
            </p>
            <div className="divide-y divide-[#21262d]">
              <div className="flex items-center justify-between py-[5px] text-[12px]">
                <span className="text-[#8b949e]">Posição</span>
                <span className="font-medium text-[#e6edf3]">#{entry.position}</span>
              </div>
              <div className="flex items-center justify-between py-[5px] text-[12px]">
                <span className="text-[#8b949e]">Status</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-[2px] text-[11px] ${STATUS_CLASSES[status]}`}
                >
                  <span className="h-[5px] w-[5px] rounded-full bg-current" />
                  {STATUS_LABEL[status]}
                </span>
              </div>
            </div>
          </div>

          {/* Priority */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.5px] text-[#484f58]">
              Prioridade
            </p>
            <div className="flex gap-2">
              {(['LOW', 'NORMAL', 'HIGH', 'URGENT'] as QueuePriority[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={[
                    'flex-1 rounded-[6px] border py-[6px] text-[11px] transition',
                    entry.priority === p
                      ? PRIORITY_ACTIVE_CLASSES[p]
                      : 'border-[#30363d] bg-[#21262d] text-[#8b949e] hover:border-[#484f58]',
                  ].join(' ')}
                  onClick={() => void onUpdate(entry.id, { priority: p })}
                >
                  {PRIORITY_LABELS[p]}
                </button>
              ))}
            </div>
          </div>

          {/* Printer */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.5px] text-[#484f58]">
              Impressora
            </p>
            <div className="flex items-center justify-between py-[5px] text-[12px]">
              <span className="text-[#8b949e]">Atribuída a</span>
              {editingPrinter ? (
                <select
                  autoFocus
                  className="rounded-[4px] border border-[#388bfd] bg-[#0d1117] px-2 py-1 text-[12px] text-[#e6edf3] outline-none"
                  defaultValue={entry.printerId ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    void onUpdate(entry.id, { printerId: val === '' ? null : val });
                    setEditingPrinter(false);
                  }}
                  onBlur={() => setEditingPrinter(false)}
                >
                  <option value="">Global (sem atribuição)</option>
                  {printers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex items-center gap-2">
                  {entry.printer ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#388bfd] bg-[rgba(56,139,253,0.1)] px-2 py-[2px] text-[11px] text-[#388bfd]">
                      <span className="h-[5px] w-[5px] rounded-full bg-current" />
                      {entry.printer.name}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#484f58] bg-[rgba(72,79,88,0.1)] px-2 py-[2px] text-[11px] text-[#8b949e]">
                      <span className="h-[5px] w-[5px] rounded-full bg-current" />
                      Global
                    </span>
                  )}
                  <button
                    type="button"
                    className="text-[11px] text-[#388bfd] underline underline-offset-2"
                    onClick={() => setEditingPrinter(true)}
                  >
                    Alterar
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2 border-t border-[#30363d] pt-3">
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-[6px] border border-[#30363d] bg-[#21262d] px-3 py-2 text-[13px] font-medium text-[#e6edf3] transition hover:border-[#484f58]"
              onClick={() => onBumpToTop(entry.id)}
            >
              ↑ Mover para o topo
            </button>
            {entry.printerId ? (
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-[6px] border border-[#30363d] bg-[#21262d] px-3 py-2 text-[13px] font-medium text-[#e6edf3] transition hover:border-[#484f58]"
                onClick={() => void onUpdate(entry.id, { printerId: null })}
              >
                ↺ Recolocar na fila global
              </button>
            ) : null}
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-[6px] border border-[rgba(248,81,73,0.4)] bg-transparent px-3 py-2 text-[13px] font-medium text-[#f85149] transition hover:border-[#f85149]"
              onClick={() => void onCancel(entry.id)}
            >
              ✕ Remover da fila
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
```

- [ ] **Step 2: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/components/queue/queue-entry-slide-over.tsx
git commit -m "feat(ui): add QueueEntrySlideOver component"
```

---

### Task 8: `QueueTable` component

**Files:**
- Create: `apps/web/components/queue/queue-table.tsx`

- [ ] **Step 1: Create the component**

```tsx
'use client';

import { GripVertical } from 'lucide-react';

import type { PrinterSummaryDto, QueueEntrySummaryDto } from '@/lib/api/types';

export type QueueFilterValue = string | null | undefined;
// undefined = Todos, null = Global only, string = specific printerId

function deriveStatus(entry: QueueEntrySummaryDto): 'locked' | 'dispatching' | 'waiting' {
  if (entry.dispatchedAt) return 'dispatching';
  if (entry.lockedAt && entry.lockExpiresAt && new Date(entry.lockExpiresAt) > new Date()) {
    return 'locked';
  }
  return 'waiting';
}

const STATUS_LABEL: Record<string, string> = {
  locked: 'Locked',
  dispatching: 'Despachando',
  waiting: 'Aguardando',
};

const STATUS_CLASSES: Record<string, string> = {
  locked: 'text-[#a371f7] bg-[rgba(163,113,247,0.1)] border-[#a371f7]',
  dispatching: 'text-[#388bfd] bg-[rgba(56,139,253,0.1)] border-[#388bfd]',
  waiting: 'text-[#d29922] bg-[rgba(210,153,34,0.1)] border-[#d29922]',
};

function priorityBarClass(priority: string): string {
  if (priority === 'URGENT' || priority === 'HIGH') return 'bg-[#f85149]';
  if (priority === 'NORMAL') return 'bg-[#d29922]';
  return 'bg-[#484f58]';
}

export function QueueTable({
  entries,
  printers,
  activeFilter,
  onFilterChange,
  onReorder,
  onAutoAssign,
  onEntryClick,
  selectedEntryId,
}: {
  entries: QueueEntrySummaryDto[];
  printers: PrinterSummaryDto[];
  activeFilter: QueueFilterValue;
  onFilterChange: (v: QueueFilterValue) => void;
  onReorder: (
    entries: { queueEntryId: string; position: number }[],
    printerId: string | null,
  ) => void;
  onAutoAssign: () => void;
  onEntryClick: (entry: QueueEntrySummaryDto) => void;
  selectedEntryId?: string;
}): React.JSX.Element {
  // Counts per queue scope for pills
  const counts = entries.reduce<Record<string, number>>((acc, e) => {
    const key = e.printerId ?? '__global__';
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  const visible =
    activeFilter === undefined
      ? entries
      : activeFilter === null
        ? entries.filter((e) => !e.printerId)
        : entries.filter((e) => e.printerId === activeFilter);

  function handleDrop(targetEntry: QueueEntrySummaryDto, sourceId: string) {
    if (sourceId === targetEntry.id) return;
    const sourceEntry = entries.find((e) => e.id === sourceId);
    if (!sourceEntry || sourceEntry.printerId !== targetEntry.printerId) return;

    const scope = entries.filter((e) => e.printerId === sourceEntry.printerId);
    const sourceIdx = scope.findIndex((e) => e.id === sourceId);
    const targetIdx = scope.findIndex((e) => e.id === targetEntry.id);
    if (sourceIdx < 0 || targetIdx < 0) return;

    const reordered = [...scope];
    const [moved] = reordered.splice(sourceIdx, 1);
    if (!moved) return;
    reordered.splice(targetIdx, 0, moved);

    onReorder(
      reordered.map((e, i) => ({ queueEntryId: e.id, position: i + 1 })),
      sourceEntry.printerId,
    );
  }

  return (
    <div className="overflow-hidden rounded-[8px] border border-[#30363d] bg-[#0d1117]">
      {/* Topbar */}
      <div className="flex items-center gap-2 border-b border-[#30363d] bg-[#161b22] px-4 py-2">
        <span className="text-[15px] font-semibold text-[#e6edf3]">Fila</span>
        <span className="text-[12px] text-[#484f58]">{entries.length} itens</span>

        <div className="flex flex-1 gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {([
            { label: 'Todos', value: undefined as QueueFilterValue, count: entries.length },
            { label: 'Global', value: null as QueueFilterValue, count: counts['__global__'] ?? 0 },
            ...printers
              .filter((p) => (counts[p.id] ?? 0) > 0 || activeFilter === p.id)
              .map((p) => ({ label: p.name, value: p.id as QueueFilterValue, count: counts[p.id] ?? 0 })),
          ] as { label: string; value: QueueFilterValue; count: number }[]).map(({ label, value, count }) => (
            <button
              key={label}
              type="button"
              onClick={() => onFilterChange(value)}
              className={[
                'flex-shrink-0 rounded-full border px-[10px] py-[3px] text-[12px] transition',
                activeFilter === value
                  ? 'border-[#388bfd] bg-[rgba(56,139,253,0.15)] text-[#388bfd]'
                  : 'border-[#30363d] bg-[#21262d] text-[#8b949e] hover:border-[#484f58]',
              ].join(' ')}
            >
              {label}{' '}
              <span className="ml-1 rounded-full bg-[#30363d] px-[5px] text-[10px] text-[#8b949e]">
                {count}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="ml-auto flex-shrink-0 rounded-[6px] bg-[#388bfd] px-3 py-[5px] text-[12px] font-medium text-white hover:bg-[#2f7de8]"
          onClick={onAutoAssign}
        >
          ⚡ Auto-assign
        </button>
      </div>

      {/* Column headers */}
      <div
        className="grid items-center gap-[10px] border-b border-[#30363d] bg-[#161b22] px-4 py-[6px] text-[11px] font-semibold uppercase tracking-[0.5px] text-[#484f58]"
        style={{ gridTemplateColumns: '16px 6px 1fr 110px 100px 24px' }}
      >
        <span />
        <span />
        <span>Job</span>
        <span>Impressora</span>
        <span>Status</span>
        <span />
      </div>

      {/* Rows */}
      {visible.length === 0 ? (
        <div className="px-4 py-10 text-center text-[13px] text-[#484f58]">
          {activeFilter === undefined
            ? 'Nenhum job na fila'
            : activeFilter === null
              ? 'Nenhum job na fila global'
              : 'Nenhum job para esta impressora'}
        </div>
      ) : (
        visible.map((entry) => {
          const status = deriveStatus(entry);
          const isLocked = status === 'locked';
          const isSelected = entry.id === selectedEntryId;
          const showManualBadge = entry.source === 'MANUAL' && !!entry.printerId;
          const showAgentBadge = entry.source === 'AUTO_ASSIGN';

          return (
            <div
              key={entry.id}
              className={[
                'grid cursor-pointer items-center gap-[10px] border-b border-[#21262d] px-4 py-[8px] transition last:border-b-0',
                isSelected
                  ? 'border-r-2 border-r-[#388bfd] bg-[rgba(56,139,253,0.06)]'
                  : showManualBadge
                    ? 'bg-[rgba(210,153,34,0.03)] hover:bg-[rgba(255,255,255,0.02)]'
                    : 'hover:bg-[rgba(255,255,255,0.02)]',
              ].join(' ')}
              style={{ gridTemplateColumns: '16px 6px 1fr 110px 100px 24px' }}
              draggable={!isLocked}
              onDragStart={(e) => {
                if (!isLocked) e.dataTransfer.setData('text/plain', entry.id);
              }}
              onDragOver={(e) => {
                if (!isLocked) e.preventDefault();
              }}
              onDrop={(e) => {
                const sourceId = e.dataTransfer.getData('text/plain');
                if (sourceId) handleDrop(entry, sourceId);
              }}
              onClick={() => onEntryClick(entry)}
            >
              <GripVertical
                className={[
                  'h-4 w-4',
                  isLocked ? 'cursor-not-allowed text-[#21262d]' : 'cursor-grab text-[#30363d] hover:text-[#484f58]',
                ].join(' ')}
              />

              <div
                className={['h-[22px] w-[4px] rounded-[2px]', priorityBarClass(entry.priority)].join(' ')}
              />

              <div className="min-w-0">
                <div className="flex items-center gap-[6px] text-[13px] font-medium text-[#e6edf3]">
                  <span className="truncate">{entry.job?.title ?? '—'}</span>
                  {showAgentBadge ? (
                    <span className="flex-shrink-0 rounded-[3px] border border-[rgba(163,113,247,0.35)] bg-[rgba(163,113,247,0.1)] px-[5px] py-[1px] text-[9px] text-[#a371f7]">
                      agente
                    </span>
                  ) : null}
                  {showManualBadge ? (
                    <span className="flex-shrink-0 rounded-[3px] border border-[rgba(210,153,34,0.35)] bg-[rgba(210,153,34,0.1)] px-[5px] py-[1px] text-[9px] text-[#d29922]">
                      manual
                    </span>
                  ) : null}
                </div>
                <div className="mt-[1px] text-[11px] text-[#484f58]">
                  {entry.job?.project?.name ?? '—'}
                </div>
              </div>

              {entry.printer ? (
                <span className="inline-flex items-center gap-1 self-start rounded-full border border-[#388bfd] bg-[rgba(56,139,253,0.1)] px-2 py-[2px] text-[11px] text-[#388bfd]">
                  <span className="h-[5px] w-[5px] rounded-full bg-current" />
                  {entry.printer.name}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 self-start rounded-full border border-[#484f58] bg-[rgba(72,79,88,0.1)] px-2 py-[2px] text-[11px] text-[#8b949e]">
                  <span className="h-[5px] w-[5px] rounded-full bg-current" />
                  Global
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1 self-start rounded-full border px-2 py-[2px] text-[11px] ${STATUS_CLASSES[status]}`}
              >
                <span className="h-[5px] w-[5px] rounded-full bg-current" />
                {STATUS_LABEL[status]}
              </span>

              <span className="text-center text-[16px] text-[#484f58] hover:text-[#8b949e]">⋯</span>
            </div>
          );
        })
      )}
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/components/queue/queue-table.tsx
git commit -m "feat(ui): add QueueTable with filter pills and drag-and-drop"
```

---

### Task 9: Rewrite `app/queue/page.tsx`

**Files:**
- Modify: `apps/web/app/queue/page.tsx`

- [ ] **Step 1: Replace full file contents**

```tsx
'use client';

import { useState, useTransition } from 'react';

import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { QueueEntrySlideOver } from '@/components/queue/queue-entry-slide-over';
import { QueueTable, type QueueFilterValue } from '@/components/queue/queue-table';
import { useConnectors } from '@/hooks/use-connectors';
import { usePrinters } from '@/hooks/use-printers';
import { useQueue } from '@/hooks/use-queue';

export default function QueuePage(): React.JSX.Element {
  const [activeFilter, setActiveFilter] = useState<QueueFilterValue>(undefined);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const queue = useQueue({ page: 1, pageSize: 200 });
  const printers = usePrinters({ page: 1, pageSize: 100 });
  const connectors = useConnectors();

  if (queue.isLoading || printers.isLoading) {
    return <LoadingState title="Carregando fila" />;
  }

  if (queue.error || printers.error || !queue.data) {
    return (
      <ErrorState
        onRetry={() => {
          void queue.refetch();
          void printers.refetch();
        }}
        description={queue.error?.message ?? printers.error?.message}
      />
    );
  }

  const entries = queue.data.items;
  const printerList = printers.data?.items ?? [];
  const activeConnector = connectors.data?.find((c) => c.status === 'ONLINE');
  const selectedEntry = selectedEntryId ? (entries.find((e) => e.id === selectedEntryId) ?? null) : null;

  function handleBumpToTop(entryId: string) {
    const entry = entries.find((e) => e.id === entryId);
    if (!entry) return;

    const scope = entries.filter((e) => e.printerId === entry.printerId);
    const others = scope.filter((e) => e.id !== entryId);
    const reordered = [entry, ...others].map((e, i) => ({
      queueEntryId: e.id,
      position: i + 1,
    }));

    startTransition(async () => {
      await queue.reorder({ printerId: entry.printerId ?? null, entries: reordered });
    });
  }

  return (
    <div className="space-y-4">
      {activeConnector ? (
        <div className="flex items-center gap-2 rounded-[6px] border border-[rgba(163,113,247,0.15)] bg-[rgba(163,113,247,0.06)] px-4 py-[5px] text-[11px] text-[#a371f7]">
          <span className="h-[6px] w-[6px] animate-pulse rounded-full bg-[#a371f7] shadow-[0_0_5px_#a371f7]" />
          <span>Agente ativo · {activeConnector.name}</span>
          <button
            type="button"
            className="ml-auto underline underline-offset-2 opacity-70 hover:opacity-100"
          >
            Pausar agente
          </button>
        </div>
      ) : null}

      {entries.length === 0 ? (
        <EmptyState
          title="Fila vazia"
          description="Nenhum job na fila. Quando novos jobs forem enfileirados eles aparecerão aqui."
        />
      ) : (
        <QueueTable
          entries={entries}
          printers={printerList}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          onReorder={(reordered, printerId) =>
            startTransition(async () => {
              await queue.reorder({ printerId, entries: reordered });
            })
          }
          onAutoAssign={() =>
            startTransition(async () => {
              await queue.autoAssign();
            })
          }
          onEntryClick={(entry) => setSelectedEntryId(entry.id)}
          selectedEntryId={selectedEntry?.id}
        />
      )}

      {selectedEntry ? (
        <QueueEntrySlideOver
          entry={selectedEntry}
          printers={printerList}
          onClose={() => setSelectedEntryId(null)}
          onUpdate={async (id, data) => {
            await queue.update(id, data);
          }}
          onCancel={async (id) => {
            await queue.cancel(id);
            setSelectedEntryId(null);
          }}
          onBumpToTop={handleBumpToTop}
        />
      ) : null}
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/app/queue/page.tsx
git commit -m "feat(ui): rewrite Queue page with dark industrial design"
```

---

### Task 10: Cleanup — remove superseded components

**Files:**
- Delete: `apps/web/components/queue/queue-board.tsx`
- Delete: `apps/web/components/queue/queue-list.tsx`
- Delete: `apps/web/components/queue/queue-filters.tsx`

- [ ] **Step 1: Delete the files**

```bash
rm apps/web/components/queue/queue-board.tsx
rm apps/web/components/queue/queue-list.tsx
rm apps/web/components/queue/queue-filters.tsx
```

- [ ] **Step 2: Typecheck — verify no imports remain**

```bash
pnpm typecheck
```

Expected: no errors referencing the deleted files.

- [ ] **Step 3: Start dev server and verify the page**

```bash
pnpm dev
```

Open `http://localhost:3000/queue`. Verify:
- Dark industrial table renders
- Filter pills show with per-queue counts
- Clicking a row opens the slide-over from the right
- Backdrop click closes the slide-over
- Drag handle appears on unlocked entries
- Agent bar appears if a connector with status ONLINE exists

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore(ui): remove superseded queue-board, queue-list, queue-filters"
```
