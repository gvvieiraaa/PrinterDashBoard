'use client';

import { Badge } from '@print-farm/ui';
import type { JobStatus } from '@print-farm/shared';

const jobStatusStyles: Record<JobStatus, string> = {
  DRAFT: 'bg-slate-500/15 text-slate-200 border border-slate-500/20',
  QUEUED: 'bg-violet-500/15 text-violet-200 border border-violet-500/20',
  READY: 'bg-sky-500/15 text-sky-200 border border-sky-500/20',
  DISPATCHING: 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/20',
  PRINTING: 'bg-[#8ef58a]/15 text-[#bafab7] border border-[#8ef58a]/25',
  PAUSED: 'bg-amber-500/15 text-amber-200 border border-amber-500/20',
  COMPLETED: 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/20',
  FAILED: 'bg-rose-500/15 text-rose-200 border border-rose-500/20',
  CANCELED: 'bg-zinc-500/15 text-zinc-200 border border-zinc-500/20',
};

export function JobStatusBadge({
  status,
}: {
  status: JobStatus;
}): React.JSX.Element {
  return <Badge className={jobStatusStyles[status]}>{status.replace('_', ' ')}</Badge>;
}
