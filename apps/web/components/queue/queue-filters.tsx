'use client';

import type { PrinterSummaryDto } from '@/lib/api/types';

export interface QueueFiltersValue {
  printerId: string;
  priority: string;
  status: string;
  material: string;
  search: string;
}

export function QueueFilters({
  value,
  printers,
  onChange,
}: {
  value: QueueFiltersValue;
  printers: PrinterSummaryDto[];
  onChange: (next: QueueFiltersValue) => void;
}): React.JSX.Element {
  return (
    <div className="grid gap-3 rounded-3xl border border-white/10 bg-[#0b1220]/85 p-5 md:grid-cols-5">
      <select
        className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
        value={value.printerId}
        onChange={(event) => onChange({ ...value, printerId: event.target.value })}
      >
        <option value="">All queues</option>
        <option value="global">Global only</option>
        {printers.map((printer) => (
          <option key={printer.id} value={printer.id}>
            {printer.name}
          </option>
        ))}
      </select>
      <select
        className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
        value={value.priority}
        onChange={(event) => onChange({ ...value, priority: event.target.value })}
      >
        <option value="">All priorities</option>
        {['LOW', 'NORMAL', 'HIGH', 'URGENT'].map((priority) => (
          <option key={priority} value={priority}>
            {priority}
          </option>
        ))}
      </select>
      <select
        className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
        value={value.status}
        onChange={(event) => onChange({ ...value, status: event.target.value })}
      >
        <option value="">All job states</option>
        {['QUEUED', 'READY', 'DISPATCHING', 'PRINTING', 'PAUSED'].map((status) => (
          <option key={status} value={status}>
            {status}
          </option>
        ))}
      </select>
      <input
        className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500"
        placeholder="Filter by material"
        value={value.material}
        onChange={(event) => onChange({ ...value, material: event.target.value })}
      />
      <input
        className="rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500"
        placeholder="Search job or project"
        value={value.search}
        onChange={(event) => onChange({ ...value, search: event.target.value })}
      />
    </div>
  );
}
