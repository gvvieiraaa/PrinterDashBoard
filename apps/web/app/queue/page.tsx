'use client';

import { useState, useTransition } from 'react';

import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { QueueEntrySlideOver } from '@/components/queue/queue-entry-slide-over';
import { QueueTable, type QueueFilterValue } from '@/components/queue/queue-table';
import { useConnectors } from '@/hooks/use-connectors';
import { usePrinters } from '@/hooks/use-printers';
import { useQueue } from '@/hooks/use-queue';

export default function QueuePage(): React.JSX.Element {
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
    const reordered = [entry, ...others].map((e, i) => ({
      queueEntryId: e.id,
      position: i + 1,
    }));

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
          <button
            type="button"
            className="ml-auto underline underline-offset-2 opacity-70 hover:opacity-100"
          >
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
          onUpdate={async (id, data) => {
            await queue.update(id, data);
          }}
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
