'use client';

import { Badge } from '@print-farm/ui';
import type { PrinterStatus } from '@print-farm/shared';

const printerStatusStyles: Record<PrinterStatus, string> = {
  OFFLINE: 'bg-slate-500/15 text-slate-200 border border-slate-500/20',
  IDLE: 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/20',
  PREPARING: 'bg-sky-500/15 text-sky-200 border border-sky-500/20',
  PRINTING: 'bg-[#8ef58a]/15 text-[#bafab7] border border-[#8ef58a]/25',
  PAUSED: 'bg-amber-500/15 text-amber-200 border border-amber-500/20',
  ERROR: 'bg-rose-500/15 text-rose-200 border border-rose-500/20',
  MAINTENANCE: 'bg-fuchsia-500/15 text-fuchsia-200 border border-fuchsia-500/20',
};

export function PrinterStatusBadge({
  status,
}: {
  status: PrinterStatus;
}): React.JSX.Element {
  return <Badge className={printerStatusStyles[status]}>{status.replace('_', ' ')}</Badge>;
}
