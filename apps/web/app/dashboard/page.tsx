'use client';

import { AlertTriangle, CheckCircle2, Layers3, Printer, TimerReset } from 'lucide-react';

import { KpiCard } from '@/components/dashboard/kpi-card';
import { PrinterCard } from '@/components/dashboard/printer-card';
import { AppPageHeader } from '@/components/common/app-page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { useDashboardOverview } from '@/hooks/use-dashboard-overview';
import { formatDateTime } from '@/lib/utils';

export default function DashboardPage(): React.JSX.Element {
  const { data, error, isLoading, refetch } = useDashboardOverview();

  if (isLoading) {
    return <LoadingState title="Carregando dashboard da farm" />;
  }

  if (error || !data) {
    return <ErrorState onRetry={() => void refetch()} description={error?.message} />;
  }

  return (
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="Ops center"
        title="Dashboard"
        description="Visibilidade operacional da farm com status atual, fila pendente, eventos recentes e contexto de impressao em tempo real."
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          label="Fleet"
          value={data.kpis.printerCount}
          description="Printers cadastradas na operacao."
          icon={Printer}
        />
        <KpiCard
          label="Printing"
          value={data.kpis.printingCount}
          description="Equipamentos em impressao ativa."
          icon={Layers3}
        />
        <KpiCard
          label="Completed"
          value={data.kpis.completedJobs}
          description="Jobs concluidos no historico persistido."
          icon={CheckCircle2}
        />
        <KpiCard
          label="Alerts"
          value={data.kpis.alertCount}
          description="Alertas abertos pedindo triagem."
          icon={AlertTriangle}
        />
        <KpiCard
          label="Queue"
          value={data.kpis.queueCount}
          description="Entradas aguardando despacho."
          icon={TimerReset}
        />
      </section>

      {data.printers.length === 0 ? (
        <EmptyState
          title="Nenhuma impressora encontrada"
          description="A farm ainda nao possui printers registradas para compor o painel operacional."
        />
      ) : (
        <section className="grid gap-5 xl:grid-cols-2">
          {data.printers.map((printer) => (
            <PrinterCard key={printer.id} printer={printer} />
          ))}
        </section>
      )}

      <section className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-white">Recent events</h2>
            <span className="text-sm text-slate-400">{data.recentEvents.length} items</span>
          </div>
          <div className="mt-5 space-y-3">
            {data.recentEvents.map((event) => (
              <div key={event.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold text-white">{event.printer.name}</p>
                  <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                    {formatDateTime(event.occurredAt)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-200">{event.eventType}</p>
                <p className="mt-1 text-sm text-slate-400">{event.message}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-white">Queue summary</h2>
              <span className="text-sm text-slate-400">{data.recentQueueEntries.length} visible</span>
            </div>
            <div className="mt-5 space-y-3">
              {data.recentQueueEntries.map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-white">{entry.job?.title ?? 'Unknown job'}</p>
                      <p className="mt-1 text-sm text-slate-400">
                        {entry.printer?.name ?? 'Global queue'} · {entry.priority}
                      </p>
                    </div>
                    <span className="rounded-full border border-white/10 px-3 py-1 text-sm text-slate-300">
                      #{entry.position}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-white">Latest jobs</h2>
              <span className="text-sm text-slate-400">{data.recentJobs.length} items</span>
            </div>
            <div className="mt-5 space-y-3">
              {data.recentJobs.map((job) => (
                <div key={job.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="font-semibold text-white">{job.title}</p>
                  <p className="mt-1 text-sm text-slate-400">
                    {job.printer?.name ?? 'Global queue'} · {job.status}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
