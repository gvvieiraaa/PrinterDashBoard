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
