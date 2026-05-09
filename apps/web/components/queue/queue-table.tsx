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
