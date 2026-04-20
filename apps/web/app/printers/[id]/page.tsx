'use client';

import { use } from 'react';
import Link from 'next/link';

import { AppPageHeader } from '@/components/common/app-page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { PrinterEventTimeline } from '@/components/printers/printer-event-timeline';
import { PrinterStatusBadge } from '@/components/printers/printer-status-badge';
import { useJobs } from '@/hooks/use-jobs';
import { usePrinter } from '@/hooks/use-printer';
import { useQueue } from '@/hooks/use-queue';
import { formatDateTime, formatPercentage, formatTemperature } from '@/lib/utils';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function PrinterDetailsPage({ params }: PageProps): React.JSX.Element {
  const printerId = use(params).id;
  const { printer, events, snapshots, error, isLoading, refetch } = usePrinter(printerId);
  const jobs = useJobs({ page: 1, pageSize: 6, printerId });
  const queue = useQueue({ page: 1, pageSize: 6, printerId });

  if (isLoading || jobs.isLoading || queue.isLoading) {
    return <LoadingState title="Carregando detalhes da printer" />;
  }

  if (error || jobs.error || queue.error || !printer) {
    return (
      <ErrorState
        onRetry={() => {
          void refetch();
          void jobs.refetch();
          void queue.refetch();
        }}
        description={error?.message ?? jobs.error?.message ?? queue.error?.message}
      />
    );
  }

  const latestSnapshot = snapshots[0] ?? printer.snapshots[0];

  return (
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="Printer detail"
        title={printer.name}
        description={`${printer.model} com historico recente de snapshots, timeline de eventos, jobs associados e fila dedicada.`}
        actions={<PrinterStatusBadge status={printer.status} />}
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Metric label="Progress" value={formatPercentage(latestSnapshot?.progressPercent ?? null)} />
        <Metric label="Nozzle" value={formatTemperature(latestSnapshot?.nozzleTemperatureC)} />
        <Metric label="Bed" value={formatTemperature(latestSnapshot?.bedTemperatureC)} />
        <Metric label="Last seen" value={formatDateTime(latestSnapshot?.capturedAt)} />
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <h2 className="text-xl font-semibold text-white">Recent snapshots</h2>
          <div className="mt-5 space-y-3">
            {snapshots.map((snapshot) => (
              <div key={snapshot.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <PrinterStatusBadge status={snapshot.status} />
                  <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                    {formatDateTime(snapshot.capturedAt)}
                  </span>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  <SnapshotMetric label="Progress" value={formatPercentage(snapshot.progressPercent)} />
                  <SnapshotMetric label="Nozzle" value={formatTemperature(snapshot.nozzleTemperatureC)} />
                  <SnapshotMetric label="Bed" value={formatTemperature(snapshot.bedTemperatureC)} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <h2 className="text-xl font-semibold text-white">Event timeline</h2>
          <div className="mt-5">
            {events.length === 0 ? (
              <EmptyState
                title="Sem eventos recentes"
                description="Esta printer ainda nao registrou eventos operacionais no periodo consultado."
              />
            ) : (
              <PrinterEventTimeline events={events} />
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <h2 className="text-xl font-semibold text-white">Recent jobs</h2>
          <div className="mt-5 space-y-3">
            {jobs.data?.items.length ? (
              jobs.data.items.map((job) => (
                <Link
                  key={job.id}
                  href={`/jobs/${job.id}`}
                  className="block rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:bg-white/[0.05]"
                >
                  <p className="font-semibold text-white">{job.title}</p>
                  <p className="mt-1 text-sm text-slate-400">
                    {job.project?.name ?? 'No project'} · {job.status}
                  </p>
                </Link>
              ))
            ) : (
              <EmptyState
                title="Sem jobs recentes"
                description="Nenhum job associado a esta printer foi encontrado."
              />
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <h2 className="text-xl font-semibold text-white">Dedicated queue</h2>
          <div className="mt-5 space-y-3">
            {queue.data?.items.length ? (
              queue.data.items.map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-white">{entry.job?.title ?? 'Unknown job'}</p>
                    <span className="text-sm text-slate-400">#{entry.position}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-400">
                    {entry.priority} · {entry.job?.requiredMaterial ?? 'No material constraint'}
                  </p>
                </div>
              ))
            ) : (
              <EmptyState
                title="Fila dedicada vazia"
                description="Nao ha entradas aguardando nesta printer."
              />
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: string;
}): React.JSX.Element {
  return (
    <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-5">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-3 text-2xl font-semibold text-white">{value}</p>
    </div>
  );
}

function SnapshotMetric({
  label,
  value,
}: {
  label: string;
  value: string;
}): React.JSX.Element {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#09101d] p-3">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-2 text-sm font-semibold text-white">{value}</p>
    </div>
  );
}
