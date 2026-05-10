'use client';

import { X } from 'lucide-react';
import { useState, useTransition } from 'react';

import type { QueuePriority } from '@print-farm/shared';

import { createJob } from '@/lib/api/jobs';
import type { PrinterSummaryDto } from '@/lib/api/types';

const PRIORITY_VALUES: QueuePriority[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

const PRIORITY_ACTIVE_CLASSES: Record<QueuePriority, string> = {
  LOW: 'border-[#484f58] bg-[rgba(72,79,88,0.15)] text-[#8b949e]',
  NORMAL: 'border-[#d29922] bg-[rgba(210,153,34,0.1)] text-[#d29922]',
  HIGH: 'border-[#f85149] bg-[rgba(248,81,73,0.1)] text-[#f85149]',
  URGENT: 'border-[#f85149] bg-[rgba(248,81,73,0.15)] text-[#f85149] font-semibold',
};

const PRIORITY_LABELS: Record<QueuePriority, string> = {
  LOW: 'Baixa',
  NORMAL: 'Normal',
  HIGH: 'Alta',
  URGENT: 'Urgente',
};

export function CreateJobSlideOver({
  printers,
  onClose,
  onSuccess,
}: {
  printers: PrinterSummaryDto[];
  onClose: () => void;
  onSuccess: () => void;
}): React.JSX.Element {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<QueuePriority>('NORMAL');
  const [printerId, setPrinterId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (title.trim().length < 2) {
      setError('O título deve ter pelo menos 2 caracteres.');
      return;
    }

    setError(null);

    startTransition(async () => {
      try {
        await createJob({
          title: title.trim(),
          priority,
          printerId: printerId || null,
        });
        onSuccess();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao criar job.');
      }
    });
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/45" onClick={onClose} />

      <div className="fixed inset-y-0 right-0 z-50 flex w-[380px] flex-col overflow-y-auto border-l border-[#30363d] bg-[#161b22]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#30363d] bg-[#161b22] p-4">
          <div>
            <p className="text-[14px] font-semibold text-[#e6edf3]">Novo Job</p>
            <p className="text-[12px] text-[#8b949e]">Cria um job e enfileira automaticamente</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#8b949e] transition hover:bg-white/[0.06] hover:text-[#e6edf3]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-5 p-4">
          {/* Title */}
          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium uppercase tracking-[0.1em] text-[#8b949e]">
              Título
            </label>
            <input
              autoFocus
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Suporte P1S — versão 3"
              className="w-full rounded-[6px] border border-[#30363d] bg-[#0d1117] px-3 py-2.5 text-[13px] text-[#e6edf3] outline-none placeholder:text-[#484f58] focus:border-[#388bfd]"
              disabled={isPending}
            />
          </div>

          {/* Priority */}
          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium uppercase tracking-[0.1em] text-[#8b949e]">
              Prioridade
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {PRIORITY_VALUES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  disabled={isPending}
                  className={`rounded-[6px] border px-2 py-2 text-[11px] transition ${
                    priority === p
                      ? PRIORITY_ACTIVE_CLASSES[p]
                      : 'border-[#30363d] bg-transparent text-[#8b949e] hover:border-[#484f58] hover:text-[#e6edf3]'
                  }`}
                >
                  {PRIORITY_LABELS[p]}
                </button>
              ))}
            </div>
          </div>

          {/* Printer (optional) */}
          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium uppercase tracking-[0.1em] text-[#8b949e]">
              Impressora <span className="normal-case text-[#484f58]">(opcional)</span>
            </label>
            <select
              value={printerId}
              onChange={(e) => setPrinterId(e.target.value)}
              disabled={isPending}
              className="w-full rounded-[6px] border border-[#30363d] bg-[#0d1117] px-3 py-2.5 text-[13px] text-[#e6edf3] outline-none focus:border-[#388bfd]"
            >
              <option value="">Fila global (auto-assign)</option>
              {printers.map((printer) => (
                <option key={printer.id} value={printer.id}>
                  {printer.name} — {printer.model}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#484f58]">
              Sem impressora selecionada, o job entra na fila global para auto-assign.
            </p>
          </div>

          {error ? (
            <p className="rounded-[6px] border border-[rgba(248,81,73,0.3)] bg-[rgba(248,81,73,0.08)] px-3 py-2 text-[12px] text-[#f85149]">
              {error}
            </p>
          ) : null}

          {/* Actions */}
          <div className="mt-auto flex gap-2 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="flex-1 rounded-[6px] border border-[#30363d] px-4 py-2.5 text-[13px] text-[#8b949e] transition hover:border-[#484f58] hover:text-[#e6edf3] disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending || title.trim().length < 2}
              className="flex-1 rounded-[6px] bg-[#238636] px-4 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#2ea043] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending ? 'Criando…' : 'Criar Job'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
