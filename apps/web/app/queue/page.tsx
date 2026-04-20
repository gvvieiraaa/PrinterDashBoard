'use client';

import { useMemo, useState, useTransition } from 'react';

import { AppPageHeader } from '@/components/common/app-page-header';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { QueueBoard } from '@/components/queue/queue-board';
import { QueueFilters, type QueueFiltersValue } from '@/components/queue/queue-filters';
import { QueueList } from '@/components/queue/queue-list';
import { usePrinters } from '@/hooks/use-printers';
import { useQueue } from '@/hooks/use-queue';
import type { QueueEntrySummaryDto } from '@/lib/api/types';

export default function QueuePage(): React.JSX.Element {
  const [filters, setFilters] = useState<QueueFiltersValue>({
    printerId: '',
    priority: '',
    status: '',
    material: '',
    search: '',
  });
  const [isPending, startTransition] = useTransition();

  const queryFilters = useMemo(
    () => ({
      page: 1,
      pageSize: 100,
      ...(filters.printerId === 'global'
        ? { printerId: null }
        : filters.printerId
          ? { printerId: filters.printerId }
          : {}),
      ...(filters.priority ? { priority: filters.priority as never } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.material.trim() ? { material: filters.material.trim() } : {}),
      ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
    }),
    [filters],
  );

  const queue = useQueue(queryFilters);
  const printers = usePrinters({ page: 1, pageSize: 100 });

  if (queue.isLoading || printers.isLoading) {
    return <LoadingState title="Carregando fila operacional" />;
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

  const items = queue.data.items;

  const reorderWithinScope = (sourceId: string, targetId: string, printerId: string | null) => {
    const scoped = items.filter((entry) => (printerId === null ? !entry.printerId : entry.printerId === printerId));
    const sourceIndex = scoped.findIndex((entry) => entry.id === sourceId);
    const targetIndex = scoped.findIndex((entry) => entry.id === targetId);

    if (sourceIndex < 0 || targetIndex < 0) {
      return;
    }

    const reordered = [...scoped];
    const [moved] = reordered.splice(sourceIndex, 1);
    if (!moved) {
      return;
    }
    reordered.splice(targetIndex, 0, moved);

    startTransition(async () => {
      await queue.reorder({
        printerId,
        entries: reordered.map((entry, index) => ({
          queueEntryId: entry.id,
          position: index + 1,
        })),
      });
    });
  };

  return (
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="Dispatch queue"
        title="Queue"
        description="Visao operacional da fila global e das filas dedicadas por impressora, com reorder manual persistido, filtros reais e destaque visual para urgencia e bloqueio."
      />

      <QueueFilters value={filters} printers={printers.data?.items ?? []} onChange={setFilters} />

      {items.length === 0 ? (
        <EmptyState
          title="Fila vazia"
          description="Nao ha entradas para os filtros selecionados. Quando novos jobs forem enfileirados eles aparecerao aqui."
        />
      ) : (
        <>
          <QueueBoard
            entries={items}
            printers={printers.data?.items ?? []}
            onReorder={reorderWithinScope}
            onAutoAssign={() =>
              startTransition(async () => {
                await queue.autoAssign();
              })
            }
          />

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-white">Flat operational list</h2>
              <span className="text-sm text-slate-400">
                {items.length} entries {isPending ? '· updating' : ''}
              </span>
            </div>
            <QueueList entries={items as QueueEntrySummaryDto[]} />
          </section>
        </>
      )}
    </div>
  );
}
