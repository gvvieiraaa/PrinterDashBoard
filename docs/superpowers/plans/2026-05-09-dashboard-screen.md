# Dashboard Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the existing blue glassmorphic dashboard with the approved dark industrial design — 5 KPI cards, filter pills by printer status, compact printer grid with left-border status indicator, and a slide-over detail panel for each printer.

**Architecture:** All data comes from the existing `useDashboardOverview` hook (no new API calls). KPI counts are derived client-side from `data.printers`. Clicking a printer card sets `selectedPrinterId` state; the slide-over filters `data.recentEvents` by printer ID. `KpiCard` and `PrinterCard` are rewritten in place; `PrinterSlideOver` is a new file. The page is a complete rewrite.

**Tech Stack:** Next.js 15 App Router (client components), Tailwind CSS (dark design system hex tokens), Lucide icons, existing `useDashboardOverview` hook, `DashboardOverviewDto` type from `lib/api/types.ts`.

---

### Design System Tokens (reference for all tasks)

```
Base:    #0d1117   Surface: #161b22   Elevated: #21262d
Border:  #30363d   Muted:   #484f58   Subtle:   #8b949e   Primary: #e6edf3
Blue:    #388bfd   Green:   #3fb950   Amber:    #d29922
Red:     #f85149   Purple:  #a371f7
```

Status → color mapping:
- PRINTING    → Blue   `#388bfd`
- IDLE        → Green  `#3fb950`
- PREPARING   → Green  `#3fb950`
- PAUSED      → Amber  `#d29922`
- MAINTENANCE → Purple `#a371f7`
- ERROR       → Red    `#f85149`
- OFFLINE     → Muted  `#484f58`

---

### File Map

| File | Action | Responsibility |
|---|---|---|
| `apps/web/components/dashboard/kpi-card.tsx` | Rewrite | Dark industrial stat card (value + label + color variant) |
| `apps/web/components/dashboard/printer-card.tsx` | Rewrite | Compact card with left border by status, temps, job progress |
| `apps/web/components/dashboard/printer-slide-over.tsx` | Create | Fixed right panel — status, temps, job progress, events, actions |
| `apps/web/app/dashboard/page.tsx` | Rewrite | KPI row, filter pills, printer grid, slide-over state |

---

### Task 1: Rewrite `KpiCard`

**Files:**
- Modify: `apps/web/components/dashboard/kpi-card.tsx`

- [ ] **Step 1: Read current file**

```bash
# Read the file before changing it (required before any Edit/Write)
```

Read `apps/web/components/dashboard/kpi-card.tsx`.

- [ ] **Step 2: Replace file contents**

Replace the full contents of `apps/web/components/dashboard/kpi-card.tsx`:

```tsx
'use client';

type KpiVariant = 'default' | 'blue' | 'green' | 'amber' | 'red';

const VARIANT_VALUE_COLOR: Record<KpiVariant, string> = {
  default: '#e6edf3',
  blue: '#388bfd',
  green: '#3fb950',
  amber: '#d29922',
  red: '#f85149',
};

const VARIANT_DOT_COLOR: Record<KpiVariant, string> = {
  default: '#484f58',
  blue: '#388bfd',
  green: '#3fb950',
  amber: '#d29922',
  red: '#f85149',
};

export function KpiCard({
  label,
  value,
  variant = 'default',
}: {
  label: string;
  value: number;
  variant?: KpiVariant;
}): React.JSX.Element {
  return (
    <div className="rounded-[8px] border border-[#30363d] bg-[#161b22] p-4">
      <p
        className="text-[28px] font-bold leading-none tabular-nums"
        style={{ color: VARIANT_VALUE_COLOR[variant] }}
      >
        {value}
      </p>
      <div className="mt-2 flex items-center gap-[6px]">
        <span
          className="h-[6px] w-[6px] flex-shrink-0 rounded-full"
          style={{ backgroundColor: VARIANT_DOT_COLOR[variant] }}
        />
        <p className="text-[11px] font-semibold uppercase tracking-[0.5px] text-[#484f58]">
          {label}
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/components/dashboard/kpi-card.tsx
git commit -m "feat(ui): rewrite KpiCard to dark industrial design"
```

---

### Task 2: Rewrite `PrinterCard`

**Files:**
- Modify: `apps/web/components/dashboard/printer-card.tsx`

- [ ] **Step 1: Read current file and types**

Read:
1. `apps/web/components/dashboard/printer-card.tsx`
2. `apps/web/lib/api/types.ts` (find `DashboardOverviewDto` near line 360 — verify the shape of `printers` and what `snapshots`, `jobs`, and `location` look like)

- [ ] **Step 2: Replace file contents**

Replace the full contents of `apps/web/components/dashboard/printer-card.tsx`:

```tsx
'use client';

import type { DashboardOverviewDto } from '@/lib/api/types';

type DashboardPrinter = DashboardOverviewDto['printers'][number];

const STATUS_BORDER_COLOR: Record<string, string> = {
  PRINTING: '#388bfd',
  IDLE: '#3fb950',
  PREPARING: '#3fb950',
  PAUSED: '#d29922',
  MAINTENANCE: '#a371f7',
  ERROR: '#f85149',
  OFFLINE: '#484f58',
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  PRINTING: 'text-[#388bfd] bg-[rgba(56,139,253,0.1)] border-[#388bfd]',
  IDLE: 'text-[#3fb950] bg-[rgba(63,185,80,0.1)] border-[#3fb950]',
  PREPARING: 'text-[#3fb950] bg-[rgba(63,185,80,0.1)] border-[#3fb950]',
  PAUSED: 'text-[#d29922] bg-[rgba(210,153,34,0.1)] border-[#d29922]',
  MAINTENANCE: 'text-[#a371f7] bg-[rgba(163,113,247,0.1)] border-[#a371f7]',
  ERROR: 'text-[#f85149] bg-[rgba(248,81,73,0.1)] border-[#f85149]',
  OFFLINE: 'text-[#484f58] bg-[rgba(72,79,88,0.1)] border-[#484f58]',
};

const STATUS_LABEL: Record<string, string> = {
  PRINTING: 'Imprimindo',
  IDLE: 'Online',
  PREPARING: 'Preparando',
  PAUSED: 'Pausado',
  MAINTENANCE: 'Manutenção',
  ERROR: 'Erro',
  OFFLINE: 'Offline',
};

export function PrinterCard({
  printer,
  selected,
  onClick,
}: {
  printer: DashboardPrinter;
  selected: boolean;
  onClick: () => void;
}): React.JSX.Element {
  const snapshot = printer.snapshots[0];
  const currentJob = printer.jobs[0];
  const borderColor = STATUS_BORDER_COLOR[printer.status] ?? '#484f58';
  const badgeClass = STATUS_BADGE_CLASS[printer.status] ?? STATUS_BADGE_CLASS['OFFLINE'];

  return (
    <div
      className={[
        'cursor-pointer overflow-hidden rounded-[8px] border border-[#30363d] bg-[#161b22] transition',
        selected ? 'border-[#388bfd]' : 'hover:border-[#484f58]',
      ].join(' ')}
      style={{ borderLeftColor: borderColor, borderLeftWidth: '3px' }}
      onClick={onClick}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 p-3 pb-2">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-[#e6edf3]">{printer.name}</p>
          <p className="truncate text-[11px] text-[#484f58]">
            {printer.model}
            {printer.location ? ` · ${printer.location.name}` : ''}
          </p>
        </div>
        <span
          className={[
            'inline-flex flex-shrink-0 items-center gap-[4px] rounded-full border px-[7px] py-[2px] text-[10px]',
            badgeClass,
          ].join(' ')}
        >
          <span className="h-[4px] w-[4px] rounded-full bg-current" />
          {STATUS_LABEL[printer.status] ?? printer.status}
        </span>
      </div>

      {/* Temperatures */}
      <div className="mx-3 mb-2 grid grid-cols-2 gap-[1px] overflow-hidden rounded-[4px] bg-[#30363d]">
        <div className="bg-[#0d1117] px-2 py-[6px]">
          <p className="text-[10px] text-[#484f58]">Bico</p>
          <p className="text-[12px] font-medium text-[#e6edf3]">
            {snapshot?.nozzleTemperatureC != null
              ? `${Math.round(snapshot.nozzleTemperatureC)}°C`
              : '—'}
          </p>
        </div>
        <div className="bg-[#0d1117] px-2 py-[6px]">
          <p className="text-[10px] text-[#484f58]">Cama</p>
          <p className="text-[12px] font-medium text-[#e6edf3]">
            {snapshot?.bedTemperatureC != null
              ? `${Math.round(snapshot.bedTemperatureC)}°C`
              : '—'}
          </p>
        </div>
      </div>

      {/* Job + progress */}
      <div className="px-3 pb-3">
        {currentJob ? (
          <>
            <p className="truncate text-[11px] text-[#8b949e]">{currentJob.title}</p>
            <div className="mt-[5px] h-[4px] overflow-hidden rounded-full bg-[#21262d]">
              <div
                className="h-full rounded-full bg-[#388bfd] transition-all"
                style={{ width: `${snapshot?.progressPercent ?? 0}%` }}
              />
            </div>
            <p className="mt-[3px] text-right text-[10px] text-[#484f58]">
              {snapshot?.progressPercent != null
                ? `${Math.round(snapshot.progressPercent)}%`
                : '—'}
            </p>
          </>
        ) : (
          <p className="text-[11px] text-[#484f58]">Sem job ativo</p>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/components/dashboard/printer-card.tsx
git commit -m "feat(ui): rewrite PrinterCard to dark industrial design"
```

---

### Task 3: Create `PrinterSlideOver`

**Files:**
- Create: `apps/web/components/dashboard/printer-slide-over.tsx`

- [ ] **Step 1: Read types**

Read `apps/web/lib/api/types.ts`. Verify:
- `DashboardOverviewDto['printers'][number]` — the printer type with `snapshots`, `jobs`, `location`
- `DashboardOverviewDto['recentEvents']` — array type with `printer: { id, name }` and `eventType`, `message`, `occurredAt`

- [ ] **Step 2: Create the file**

Create `apps/web/components/dashboard/printer-slide-over.tsx`:

```tsx
'use client';

import Link from 'next/link';
import { X } from 'lucide-react';

import type { DashboardOverviewDto } from '@/lib/api/types';

type DashboardPrinter = DashboardOverviewDto['printers'][number];
type RecentEvent = DashboardOverviewDto['recentEvents'][number];

const STATUS_BADGE_CLASS: Record<string, string> = {
  PRINTING: 'text-[#388bfd] bg-[rgba(56,139,253,0.1)] border-[#388bfd]',
  IDLE: 'text-[#3fb950] bg-[rgba(63,185,80,0.1)] border-[#3fb950]',
  PREPARING: 'text-[#3fb950] bg-[rgba(63,185,80,0.1)] border-[#3fb950]',
  PAUSED: 'text-[#d29922] bg-[rgba(210,153,34,0.1)] border-[#d29922]',
  MAINTENANCE: 'text-[#a371f7] bg-[rgba(163,113,247,0.1)] border-[#a371f7]',
  ERROR: 'text-[#f85149] bg-[rgba(248,81,73,0.1)] border-[#f85149]',
  OFFLINE: 'text-[#484f58] bg-[rgba(72,79,88,0.1)] border-[#484f58]',
};

const STATUS_LABEL: Record<string, string> = {
  PRINTING: 'Imprimindo',
  IDLE: 'Online',
  PREPARING: 'Preparando',
  PAUSED: 'Pausado',
  MAINTENANCE: 'Manutenção',
  ERROR: 'Erro',
  OFFLINE: 'Offline',
};

export function PrinterSlideOver({
  printer,
  recentEvents,
  onClose,
}: {
  printer: DashboardPrinter;
  recentEvents: RecentEvent[];
  onClose: () => void;
}): React.JSX.Element {
  const snapshot = printer.snapshots[0];
  const currentJob = printer.jobs[0];
  const printerEvents = recentEvents.filter((e) => e.printer.id === printer.id);
  const badgeClass = STATUS_BADGE_CLASS[printer.status] ?? STATUS_BADGE_CLASS['OFFLINE'];

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/45" onClick={onClose} />

      <div className="fixed inset-y-0 right-0 z-50 flex w-[360px] flex-col overflow-y-auto border-l border-[#30363d] bg-[#161b22]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[#30363d] bg-[#161b22] p-4">
          <div>
            <p className="text-[14px] font-semibold text-[#e6edf3]">{printer.name}</p>
            <div className="mt-1 flex items-center gap-2">
              <p className="text-[11px] text-[#8b949e]">
                {printer.model}
                {printer.location ? ` · ${printer.location.name}` : ''}
              </p>
              <span
                className={[
                  'inline-flex items-center gap-[4px] rounded-full border px-[7px] py-[1px] text-[10px]',
                  badgeClass,
                ].join(' ')}
              >
                <span className="h-[4px] w-[4px] rounded-full bg-current" />
                {STATUS_LABEL[printer.status] ?? printer.status}
              </span>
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

        <div className="flex flex-col gap-5 p-4">
          {/* Temperatures */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.5px] text-[#484f58]">
              Temperaturas
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-[6px] bg-[#0d1117] p-3">
                <p className="text-[10px] text-[#484f58]">Bico</p>
                <p className="mt-[2px] text-[18px] font-medium text-[#e6edf3]">
                  {snapshot?.nozzleTemperatureC != null
                    ? `${Math.round(snapshot.nozzleTemperatureC)}°C`
                    : '—'}
                </p>
              </div>
              <div className="rounded-[6px] bg-[#0d1117] p-3">
                <p className="text-[10px] text-[#484f58]">Cama</p>
                <p className="mt-[2px] text-[18px] font-medium text-[#e6edf3]">
                  {snapshot?.bedTemperatureC != null
                    ? `${Math.round(snapshot.bedTemperatureC)}°C`
                    : '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Current job */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.5px] text-[#484f58]">
              Job atual
            </p>
            {currentJob ? (
              <div className="rounded-[6px] border border-[#30363d] bg-[#0d1117] p-3">
                <p className="text-[13px] font-medium text-[#e6edf3]">{currentJob.title}</p>
                <div className="mt-2 h-[4px] overflow-hidden rounded-full bg-[#21262d]">
                  <div
                    className="h-full rounded-full bg-[#388bfd]"
                    style={{ width: `${snapshot?.progressPercent ?? 0}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#484f58]">
                  {snapshot?.progressPercent != null
                    ? `${Math.round(snapshot.progressPercent)}%`
                    : '—'}
                </p>
              </div>
            ) : (
              <p className="text-[12px] text-[#484f58]">Nenhum job ativo</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2 border-t border-[#30363d] pt-3">
            {currentJob ? (
              <Link
                href={`/jobs/${currentJob.id}`}
                className="flex w-full items-center gap-2 rounded-[6px] border border-[#388bfd] bg-[rgba(56,139,253,0.1)] px-3 py-2 text-[13px] font-medium text-[#388bfd] transition hover:bg-[rgba(56,139,253,0.15)]"
              >
                ↗ Ver job
              </Link>
            ) : null}
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-[6px] border border-[#30363d] bg-[#21262d] px-3 py-2 text-[13px] font-medium text-[#e6edf3] transition hover:border-[#484f58]"
            >
              ⏸ Pausar impressora
            </button>
            {currentJob ? (
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-[6px] border border-[rgba(248,81,73,0.4)] bg-transparent px-3 py-2 text-[13px] font-medium text-[#f85149] transition hover:border-[#f85149]"
              >
                ✕ Cancelar job
              </button>
            ) : null}
          </div>

          {/* Recent events */}
          {printerEvents.length > 0 ? (
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.5px] text-[#484f58]">
                Eventos recentes
              </p>
              <div className="flex flex-col gap-2">
                {printerEvents.slice(0, 5).map((event) => (
                  <div
                    key={event.id}
                    className="rounded-[6px] border border-[#30363d] bg-[#0d1117] p-3"
                  >
                    <p className="text-[12px] font-medium text-[#e6edf3]">{event.eventType}</p>
                    <p className="mt-[2px] text-[11px] text-[#8b949e]">{event.message}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
```

- [ ] **Step 3: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/components/dashboard/printer-slide-over.tsx
git commit -m "feat(ui): add PrinterSlideOver component"
```

---

### Task 4: Rewrite `app/dashboard/page.tsx`

**Files:**
- Modify: `apps/web/app/dashboard/page.tsx`

- [ ] **Step 1: Read current file**

Read `apps/web/app/dashboard/page.tsx` to understand current structure before replacing.

- [ ] **Step 2: Replace file contents**

Replace the full contents of `apps/web/app/dashboard/page.tsx`:

```tsx
'use client';

import { useState } from 'react';

import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { KpiCard } from '@/components/dashboard/kpi-card';
import { PrinterCard } from '@/components/dashboard/printer-card';
import { PrinterSlideOver } from '@/components/dashboard/printer-slide-over';
import { useDashboardOverview } from '@/hooks/use-dashboard-overview';

type StatusFilter = 'all' | 'printing' | 'online' | 'attention' | 'error';

const FILTER_LABELS: Record<StatusFilter, string> = {
  all: 'Todos',
  printing: 'Imprimindo',
  online: 'Online',
  attention: 'Atenção',
  error: 'Erro',
};

const FILTER_STATUSES: Record<StatusFilter, string[]> = {
  all: [],
  printing: ['PRINTING'],
  online: ['IDLE', 'PREPARING'],
  attention: ['PAUSED', 'MAINTENANCE'],
  error: ['ERROR', 'OFFLINE'],
};

export default function DashboardPage(): React.JSX.Element {
  const { data, error, isLoading, refetch } = useDashboardOverview();
  const [activeFilter, setActiveFilter] = useState<StatusFilter>('all');
  const [selectedPrinterId, setSelectedPrinterId] = useState<string | null>(null);

  if (isLoading) {
    return <LoadingState title="Carregando dashboard" />;
  }

  if (error || !data) {
    return <ErrorState onRetry={() => void refetch()} description={error?.message} />;
  }

  const printers = data.printers;
  const printingCount = printers.filter((p) => p.status === 'PRINTING').length;
  const onlineCount = printers.filter(
    (p) => p.status === 'IDLE' || p.status === 'PREPARING',
  ).length;
  const attentionCount = printers.filter(
    (p) => p.status === 'PAUSED' || p.status === 'MAINTENANCE',
  ).length;
  const errorCount = printers.filter(
    (p) => p.status === 'ERROR' || p.status === 'OFFLINE',
  ).length;

  const filtered =
    activeFilter === 'all'
      ? printers
      : printers.filter((p) => FILTER_STATUSES[activeFilter].includes(p.status));

  const selectedPrinter = selectedPrinterId
    ? (printers.find((p) => p.id === selectedPrinterId) ?? null)
    : null;

  return (
    <div className="space-y-4">
      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <KpiCard label="Total" value={printers.length} />
        <KpiCard label="Imprimindo" value={printingCount} variant="blue" />
        <KpiCard label="Online" value={onlineCount} variant="green" />
        <KpiCard label="Atenção" value={attentionCount} variant="amber" />
        <KpiCard label="Erro" value={errorCount} variant="red" />
      </div>

      {/* Filter pills */}
      <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(Object.keys(FILTER_LABELS) as StatusFilter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setActiveFilter(f)}
            className={[
              'flex-shrink-0 rounded-full border px-[10px] py-[3px] text-[12px] transition',
              activeFilter === f
                ? 'border-[#388bfd] bg-[rgba(56,139,253,0.15)] text-[#388bfd]'
                : 'border-[#30363d] bg-[#21262d] text-[#8b949e] hover:border-[#484f58]',
            ].join(' ')}
          >
            {FILTER_LABELS[f]}
          </button>
        ))}
      </div>

      {/* Printer grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title={
            activeFilter === 'all' ? 'Nenhuma impressora' : 'Nenhuma impressora nesta categoria'
          }
          description={
            activeFilter === 'all'
              ? 'Nenhuma impressora cadastrada na organização.'
              : 'Tente outro filtro para ver impressoras.'
          }
        />
      ) : (
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}
        >
          {filtered.map((printer) => (
            <PrinterCard
              key={printer.id}
              printer={printer}
              selected={printer.id === selectedPrinterId}
              onClick={() =>
                setSelectedPrinterId((prev) => (prev === printer.id ? null : printer.id))
              }
            />
          ))}
        </div>
      )}

      {/* Slide-over */}
      {selectedPrinter ? (
        <PrinterSlideOver
          printer={selectedPrinter}
          recentEvents={data.recentEvents}
          onClose={() => setSelectedPrinterId(null)}
        />
      ) : null}
    </div>
  );
}
```

- [ ] **Step 3: Typecheck**

```bash
pnpm typecheck
```

Expected: no errors. Fix any import or type errors (e.g., `EmptyState`, `ErrorState`, `LoadingState` prop names — verify against the actual component files if needed).

- [ ] **Step 4: Commit**

```bash
git add apps/web/app/dashboard/page.tsx
git commit -m "feat(ui): rewrite Dashboard page with dark industrial design"
```
