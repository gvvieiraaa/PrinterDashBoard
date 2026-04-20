'use client';

import type { PrinterEventDto } from '@/lib/api/types';
import { formatDateTime } from '@/lib/utils';

export function PrinterEventTimeline({
  events,
}: {
  events: PrinterEventDto[];
}): React.JSX.Element {
  return (
    <div className="space-y-4">
      {events.map((event) => (
        <div key={event.id} className="flex gap-4">
          <div className="flex flex-col items-center">
            <div className="h-3 w-3 rounded-full bg-[#8ef58a]" />
            <div className="mt-2 h-full w-px bg-white/10" />
          </div>
          <div className="flex-1 rounded-2xl border border-white/10 bg-[#0b1220]/85 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-white">{event.eventType}</p>
              <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                {formatDateTime(event.occurredAt)}
              </p>
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-300">{event.message}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
