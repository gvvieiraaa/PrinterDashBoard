'use client';

import { Badge } from '@print-farm/ui';
import { GripVertical, Lock, TriangleAlert } from 'lucide-react';

import type { QueueEntrySummaryDto } from '@/lib/api/types';

import { JobStatusBadge } from '../jobs/job-status-badge';

export function QueueList({
  entries,
  draggable = false,
  onMove,
}: {
  entries: QueueEntrySummaryDto[];
  draggable?: boolean;
  onMove?: (sourceId: string, targetId: string) => void;
}): React.JSX.Element {
  return (
    <div className="space-y-3">
      {entries.map((entry) => {
        const isUrgent = entry.priority === 'URGENT';
        const isBlocked = entry.job?.status === 'FAILED' || entry.job?.status === 'PAUSED';

        return (
          <article
            key={entry.id}
            className={[
              'rounded-3xl border p-4 transition',
              isUrgent
                ? 'border-amber-400/25 bg-amber-500/10'
                : isBlocked
                  ? 'border-rose-500/20 bg-rose-500/8'
                  : 'border-white/10 bg-[#0b1220]/85',
            ].join(' ')}
            draggable={draggable}
            onDragStart={(event) => {
              if (!draggable) {
                return;
              }

              event.dataTransfer.setData('text/plain', entry.id);
            }}
            onDragOver={(event) => {
              if (draggable) {
                event.preventDefault();
              }
            }}
            onDrop={(event) => {
              if (!draggable) {
                return;
              }

              const sourceId = event.dataTransfer.getData('text/plain');
              if (sourceId && sourceId !== entry.id) {
                onMove?.(sourceId, entry.id);
              }
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                {draggable ? (
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2 text-slate-400">
                    <GripVertical className="h-4 w-4" />
                  </div>
                ) : null}
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-white">{entry.job?.title ?? 'Unknown job'}</p>
                  <p className="mt-1 text-sm text-slate-400">
                    {entry.job?.project?.name ?? 'No project'} · {entry.queueLabel}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="border border-white/10 bg-white/[0.04] text-slate-200">
                  #{entry.position}
                </Badge>
                <Badge className={isUrgent ? 'bg-amber-500/20 text-amber-100' : 'bg-white/[0.05] text-slate-200'}>
                  {entry.priority}
                </Badge>
                {entry.job ? <JobStatusBadge status={entry.job.status} /> : null}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-slate-300">
              <span>{entry.printer?.name ?? 'Global queue'}</span>
              {entry.job?.requiredMaterial ? <span>Material {entry.job.requiredMaterial}</span> : null}
              {entry.lockedByConnector ? (
                <span className="inline-flex items-center gap-1 text-sky-200">
                  <Lock className="h-4 w-4" />
                  {entry.lockedByConnector.name}
                </span>
              ) : null}
              {isBlocked ? (
                <span className="inline-flex items-center gap-1 text-rose-200">
                  <TriangleAlert className="h-4 w-4" />
                  blocked state
                </span>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
