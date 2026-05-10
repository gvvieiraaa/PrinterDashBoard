'use client';

import { Button } from '@print-farm/ui';
import { useState, useTransition } from 'react';

import type { JobDetailsDto, PrinterSummaryDto } from '@/lib/api/types';
import { formatDateTime } from '@/lib/utils';

import { JobStatusBadge } from './job-status-badge';

export function JobDetailsPanel({
  job,
  printers,
  onAssign,
  onRequeue,
  onCancel,
  onDispatch,
}: {
  job: JobDetailsDto;
  printers: PrinterSummaryDto[];
  onAssign: (printerId: string | null) => Promise<void>;
  onRequeue: (input: { printerId?: string | null; notes?: string }) => Promise<void>;
  onCancel: (reason: string) => Promise<void>;
  onDispatch: () => Promise<void>;
}): React.JSX.Element {
  const [selectedPrinterId, setSelectedPrinterId] = useState(job.printerId ?? '');
  const [requeueNotes, setRequeueNotes] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [isPending, startTransition] = useTransition();

  return (
    <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-6">
        <section className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold text-white">{job.title}</h2>
              <p className="mt-2 text-sm text-slate-400">
                {job.project?.name ?? 'No project'} · {job.fileAsset?.name ?? 'No file'}
              </p>
            </div>
            <div className="flex gap-2">
              <JobStatusBadge status={job.status} />
              <span className="rounded-full border border-white/10 px-3 py-1 text-sm text-slate-300">
                {job.priority}
              </span>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Metric label="Material" value={job.requiredMaterial ?? 'Unspecified'} />
            <Metric label="Assigned printer" value={job.printer?.name ?? 'Global queue'} />
            <Metric label="Quantity" value={String(job.quantity)} />
            <Metric label="Ready at" value={formatDateTime(job.readyAt)} />
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <h3 className="text-lg font-semibold text-white">Operational history</h3>
          <div className="mt-4 space-y-3">
            {job.attempts.map((attempt) => (
              <div key={attempt.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-white">
                    Attempt #{attempt.attemptNumber} · {attempt.connectorNode?.name ?? 'Connector'}
                  </p>
                  <JobStatusBadge status={attempt.status} />
                </div>
                <p className="mt-2 text-sm text-slate-400">
                  Started {formatDateTime(attempt.startedAt)} · Finished {formatDateTime(attempt.completedAt)}
                </p>
                {attempt.failureReason ? (
                  <p className="mt-2 text-sm text-rose-200">Failure: {attempt.failureReason}</p>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <h3 className="text-lg font-semibold text-white">Queue history</h3>
          <div className="mt-4 space-y-3">
            {job.queueEntries.map((entry) => (
              <div key={entry.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-white">{entry.queueLabel}</p>
                  <span className="text-sm text-slate-400">#{entry.position}</span>
                </div>
                <p className="mt-2 text-sm text-slate-400">
                  Enqueued {formatDateTime(entry.enqueuedAt)} · Priority {entry.priority}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="space-y-6">
        <section className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <h3 className="text-lg font-semibold text-white">Actions</h3>
          <div className="mt-4 space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm text-slate-400">Assign printer</span>
              <select
                className="w-full rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
                value={selectedPrinterId}
                onChange={(event) => setSelectedPrinterId(event.target.value)}
              >
                <option value="">Global queue</option>
                {printers.map((printer) => (
                  <option key={printer.id} value={printer.id}>
                    {printer.name}
                  </option>
                ))}
              </select>
            </label>
            <Button
              type="button"
              className="w-full bg-[#8ef58a] text-[#09111f] hover:bg-[#74db71]"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await onAssign(selectedPrinterId || null);
                })
              }
            >
              Apply assignment
            </Button>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-400">Requeue notes</span>
              <textarea
                className="min-h-28 w-full rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
                value={requeueNotes}
                onChange={(event) => setRequeueNotes(event.target.value)}
              />
            </label>
            <Button
              type="button"
              variant="outline"
              className="w-full border-white/15 bg-white/5 text-white hover:bg-white/10"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await onRequeue({
                    printerId: selectedPrinterId || null,
                    notes: requeueNotes,
                  });
                })
              }
            >
              Requeue job
            </Button>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-400">Cancel reason</span>
              <textarea
                className="min-h-24 w-full rounded-2xl border border-white/10 bg-[#09101d] px-4 py-3 text-sm text-white outline-none"
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
              />
            </label>
            <Button
              type="button"
              variant="outline"
              className="w-full border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
              disabled={isPending || cancelReason.trim().length < 2}
              onClick={() =>
                startTransition(async () => {
                  await onCancel(cancelReason);
                })
              }
            >
              Cancel job
            </Button>

            <Button
              type="button"
              className="w-full bg-sky-400 text-[#09111f] hover:bg-sky-300"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await onDispatch();
                })
              }
            >
              Request dispatch
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: string;
}): React.JSX.Element {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-3 text-sm font-semibold text-white">{value}</p>
    </div>
  );
}
