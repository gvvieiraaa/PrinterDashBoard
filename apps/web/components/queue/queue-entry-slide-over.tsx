'use client';

import { X } from 'lucide-react';
import { useState } from 'react';

import type { PatchQueueEntryInput, QueuePriority } from '@print-farm/shared';

import type { PrinterSummaryDto, QueueEntrySummaryDto } from '@/lib/api/types';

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

const PRIORITY_VALUES: QueuePriority[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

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
              {PRIORITY_VALUES.map((p) => (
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
