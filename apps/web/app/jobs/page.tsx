'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';

import { dispatchJob, cancelJob } from '@/lib/api/jobs';

import { AppPageHeader } from '@/components/common/app-page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { JobsTable } from '@/components/jobs/jobs-table';
import { QueueEntrySlideOver } from '@/components/queue/queue-entry-slide-over';
import { QueueTable, type QueueFilterValue } from '@/components/queue/queue-table';
import { useConnectors } from '@/hooks/use-connectors';
import { useJobs } from '@/hooks/use-jobs';
import { usePrinters } from '@/hooks/use-printers';
import { useQueue } from '@/hooks/use-queue';
import { cn } from '@/lib/utils';

type Tab = 'jobs' | 'queue';

export default function JobsPage(): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('jobs');

  return (
    <div className="space-y-6">
      <AppPageHeader
        eyebrow="Jobs"
        title="Jobs"
        description="Manage print jobs and the active dispatch queue."
        actions={
          <Link
            href="/jobs/new"
            className="flex items-center gap-2 rounded-2xl bg-[#8ef58a] px-4 py-2.5 text-sm font-semibold text-[#09111f] transition hover:bg-[#7ae877]"
          >
            <Plus className="h-4 w-4" />
            New job
          </Link>
        }
      />

      <div className="flex gap-1 rounded-2xl border border-white/10 bg-[#0b1220]/85 p-1 w-fit">
        {(['jobs', 'queue'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'rounded-xl px-5 py-2 text-sm font-medium transition',
              tab === t
                ? 'bg-[#8ef58a] text-[#09111f] shadow-sm'
                : 'text-white/60 hover:text-white',
            )}
          >
            {t === 'jobs' ? 'All Jobs' : 'Print Queue'}
          </button>
        ))}
      </div>

      {tab === 'jobs' ? <AllJobsTab /> : <PrintQueueTab />}
    </div>
  );
}

function AllJobsTab(): React.JSX.Element {
  const [filters, setFilters] = useState({
    page: 1,
    pageSize: 12,
    status: '',
    priority: '',
    printerId: '',
    search: '',
  });
  const [isPending, startTransition] = useTransition();
  const jobs = useJobs({
    page: filters.page,
    pageSize: filters.pageSize,
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.priority ? { priority: filters.priority } : {}),
    ...(filters.printerId ? { printerId: filters.printerId } : {}),
    ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
  });
  const printers = usePrinters({ page: 1, pageSize: 100 });

  if (jobs.isLoading || printers.isLoading) {
    return <LoadingState title="Carregando jobs" />;
  }

  if (jobs.error || printers.error || !jobs.data) {
    return (
      <ErrorState
        onRetry={() => {
          void jobs.refetch();
          void printers.refetch();
        }}
        description={jobs.error?.message ?? printers.error?.message}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-3xl border border-white/10 bg-[#0b1220]/85 p-5 md:grid-cols-4 xl:grid-cols-5">
        <select
          className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, page: 1, status: e.target.value }))}
        >
          <option value="">All statuses</option>
          {['DRAFT', 'QUEUED', 'READY', 'DISPATCHING', 'PRINTING', 'PAUSED', 'COMPLETED', 'FAILED', 'CANCELED'].map((v) => (
            <option key={v} value={v}>{v}</option>
          ))}
        </select>
        <select
          className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
          value={filters.priority}
          onChange={(e) => setFilters((f) => ({ ...f, page: 1, priority: e.target.value }))}
        >
          <option value="">All priorities</option>
          {['LOW', 'NORMAL', 'HIGH', 'URGENT'].map((v) => (
            <option key={v} value={v}>{v}</option>
          ))}
        </select>
        <select
          className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
          value={filters.printerId}
          onChange={(e) => setFilters((f) => ({ ...f, page: 1, printerId: e.target.value }))}
        >
          <option value="">All printers</option>
          {printers.data?.items.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <input
          className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 xl:col-span-2"
          placeholder="Search by title, project or file"
          value={filters.search}
          onChange={(e) => setFilters((f) => ({ ...f, page: 1, search: e.target.value }))}
        />
      </div>

      {jobs.data.items.length === 0 ? (
        <EmptyState
          title="Nenhum job encontrado"
          description="A combinacao atual de filtros nao retornou jobs. Ajuste os filtros para continuar a operacao."
        />
      ) : (
        <JobsTable
          jobs={jobs.data.items}
          onDispatch={(jobId) =>
            startTransition(async () => {
              await dispatchJob(jobId);
              await jobs.refetch();
            })
          }
          onCancel={(jobId) => {
            const reason = window.prompt('Cancel reason');
            if (!reason || reason.trim().length < 2) return;
            startTransition(async () => {
              await cancelJob(jobId, { reason });
              await jobs.refetch();
            });
          }}
        />
      )}

      <div className="flex items-center justify-between rounded-3xl border border-white/10 bg-[#0b1220]/85 px-5 py-4">
        <p className="text-sm text-slate-400">
          Page {jobs.data.page} · {jobs.data.total} jobs
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={filters.page <= 1 || isPending}
            className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/[0.06] disabled:opacity-40"
            onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
          >
            Previous
          </button>
          <button
            type="button"
            disabled={jobs.data.page * jobs.data.pageSize >= jobs.data.total || isPending}
            className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/[0.06] disabled:opacity-40"
            onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

function PrintQueueTab(): React.JSX.Element {
  const [activeFilter, setActiveFilter] = useState<QueueFilterValue>(undefined);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const queue = useQueue({ page: 1, pageSize: 100 });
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
    const reordered = [entry, ...others].map((e, i) => ({ queueEntryId: e.id, position: i + 1 }));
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
          <button type="button" className="ml-auto underline underline-offset-2 opacity-70 hover:opacity-100">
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
          {...(selectedEntry ? { selectedEntryId: selectedEntry.id } : {})}
        />
      )}

      {selectedEntry ? (
        <QueueEntrySlideOver
          entry={selectedEntry}
          printers={printerList}
          onClose={() => setSelectedEntryId(null)}
          onUpdate={async (id, data) => { await queue.update(id, data); }}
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
