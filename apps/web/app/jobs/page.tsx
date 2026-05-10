'use client';

import { useState, useTransition } from 'react';

import { dispatchJob, cancelJob } from '@/lib/api/jobs';

import { AppPageHeader } from '@/components/common/app-page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { CreateJobSlideOver } from '@/components/jobs/create-job-slide-over';
import { JobsTable } from '@/components/jobs/jobs-table';
import { usePrinters } from '@/hooks/use-printers';
import { useJobs } from '@/hooks/use-jobs';

export default function JobsPage(): React.JSX.Element {
  const [filters, setFilters] = useState({
    page: 1,
    pageSize: 12,
    status: '',
    priority: '',
    printerId: '',
    search: '',
  });
  const [showCreate, setShowCreate] = useState(false);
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
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="Production jobs"
        title="Jobs"
        description="Tabela operacional com filtros reais por status, prioridade, impressora e busca textual, ligada diretamente aos endpoints da plataforma."
        actions={
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="rounded-[6px] bg-[#238636] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-[#2ea043]"
          >
            + Novo Job
          </button>
        }
      />

      <div className="grid gap-3 rounded-3xl border border-white/10 bg-[#0b1220]/85 p-5 md:grid-cols-4 xl:grid-cols-5">
        <select
          className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
          value={filters.status}
          onChange={(event) => setFilters((current) => ({ ...current, page: 1, status: event.target.value }))}
        >
          <option value="">All statuses</option>
          {['DRAFT', 'QUEUED', 'READY', 'DISPATCHING', 'PRINTING', 'PAUSED', 'COMPLETED', 'FAILED', 'CANCELED'].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <select
          className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
          value={filters.priority}
          onChange={(event) => setFilters((current) => ({ ...current, page: 1, priority: event.target.value }))}
        >
          <option value="">All priorities</option>
          {['LOW', 'NORMAL', 'HIGH', 'URGENT'].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <select
          className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
          value={filters.printerId}
          onChange={(event) => setFilters((current) => ({ ...current, page: 1, printerId: event.target.value }))}
        >
          <option value="">All printers</option>
          {printers.data?.items.map((printer) => (
            <option key={printer.id} value={printer.id}>
              {printer.name}
            </option>
          ))}
        </select>
        <input
          className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 xl:col-span-2"
          placeholder="Search by title, project or file"
          value={filters.search}
          onChange={(event) => setFilters((current) => ({ ...current, page: 1, search: event.target.value }))}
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

            if (!reason || reason.trim().length < 2) {
              return;
            }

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
            onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
          >
            Previous
          </button>
          <button
            type="button"
            disabled={jobs.data.page * jobs.data.pageSize >= jobs.data.total || isPending}
            className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/[0.06] disabled:opacity-40"
            onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
          >
            Next
          </button>
        </div>
      </div>

      {showCreate ? (
        <CreateJobSlideOver
          printers={printers.data?.items ?? []}
          onClose={() => setShowCreate(false)}
          onSuccess={() => {
            setShowCreate(false);
            void jobs.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
