'use client';

import { Button } from '@print-farm/ui';

import type { QueueEntrySummaryDto, PrinterSummaryDto } from '@/lib/api/types';

import { QueueList } from './queue-list';

export function QueueBoard({
  entries,
  printers,
  onReorder,
  onAutoAssign,
}: {
  entries: QueueEntrySummaryDto[];
  printers: PrinterSummaryDto[];
  onReorder: (sourceId: string, targetId: string, printerId: string | null) => void;
  onAutoAssign: () => void;
}): React.JSX.Element {
  const globalEntries = entries.filter((entry) => !entry.printerId);

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button
          type="button"
          className="bg-[#8ef58a] text-[#09111f] hover:bg-[#74db71]"
          onClick={onAutoAssign}
        >
          Auto assign from global queue
        </Button>
      </div>

      <section className="space-y-3">
        <header className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Global queue</h2>
          <span className="text-sm text-slate-400">{globalEntries.length} entries</span>
        </header>
        <QueueList
          entries={globalEntries}
          draggable
          onMove={(sourceId, targetId) => onReorder(sourceId, targetId, null)}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        {printers.map((printer) => {
          const printerEntries = entries.filter((entry) => entry.printerId === printer.id);

          return (
            <section key={printer.id} className="space-y-3">
              <header className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">{printer.name}</h3>
                  <p className="text-sm text-slate-400">{printer.model}</p>
                </div>
                <span className="text-sm text-slate-400">{printerEntries.length} entries</span>
              </header>
              <QueueList
                entries={printerEntries}
                draggable
                onMove={(sourceId, targetId) => onReorder(sourceId, targetId, printer.id)}
              />
            </section>
          );
        })}
      </div>
    </div>
  );
}
