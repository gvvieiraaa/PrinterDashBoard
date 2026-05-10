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
