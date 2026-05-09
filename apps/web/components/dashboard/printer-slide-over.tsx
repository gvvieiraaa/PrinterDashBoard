'use client';

import Link from 'next/link';
import { X } from 'lucide-react';

import type { PrinterStatus } from '@print-farm/shared';
import type { DashboardOverviewDto } from '@/lib/api/types';

type DashboardPrinter = DashboardOverviewDto['printers'][number];
type RecentEvent = DashboardOverviewDto['recentEvents'][number];

const STATUS_BADGE_CLASS: Record<PrinterStatus, string> = {
  PRINTING: 'text-[#388bfd] bg-[rgba(56,139,253,0.1)] border-[#388bfd]',
  IDLE: 'text-[#3fb950] bg-[rgba(63,185,80,0.1)] border-[#3fb950]',
  PREPARING: 'text-[#3fb950] bg-[rgba(63,185,80,0.1)] border-[#3fb950]',
  PAUSED: 'text-[#d29922] bg-[rgba(210,153,34,0.1)] border-[#d29922]',
  MAINTENANCE: 'text-[#a371f7] bg-[rgba(163,113,247,0.1)] border-[#a371f7]',
  ERROR: 'text-[#f85149] bg-[rgba(248,81,73,0.1)] border-[#f85149]',
  OFFLINE: 'text-[#484f58] bg-[rgba(72,79,88,0.1)] border-[#484f58]',
};

const STATUS_LABEL: Record<PrinterStatus, string> = {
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
  const badgeClass = STATUS_BADGE_CLASS[printer.status];

  return (
    <>
      <button
        type="button"
        aria-label="Fechar"
        className="fixed inset-0 z-40 cursor-default bg-black/45"
        onClick={onClose}
      />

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
                {STATUS_LABEL[printer.status]}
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
