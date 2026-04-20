'use client';

import Link from 'next/link';

import { Button } from '@print-farm/ui';

import type { JobSummaryDto } from '@/lib/api/types';
import { formatDateTime } from '@/lib/utils';

import { DataTable, type DataTableColumn } from '../common/data-table';
import { JobStatusBadge } from './job-status-badge';

export function JobsTable({
  jobs,
  onDispatch,
  onCancel,
}: {
  jobs: JobSummaryDto[];
  onDispatch?: (jobId: string) => void;
  onCancel?: (jobId: string) => void;
}): React.JSX.Element {
  const columns: DataTableColumn<JobSummaryDto>[] = [
    {
      key: 'job',
      header: 'Job',
      render: (job) => (
        <div>
          <p className="font-semibold text-white">{job.title}</p>
          <p className="mt-1 text-sm text-slate-400">
            {job.project?.name ?? 'No project'} · {job.fileAsset?.name ?? 'No file'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (job) => <JobStatusBadge status={job.status} />,
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (job) => <span className="text-sm font-medium text-slate-200">{job.priority}</span>,
    },
    {
      key: 'printer',
      header: 'Printer',
      render: (job) => (
        <span className="text-sm text-slate-300">{job.printer?.name ?? 'Global queue'}</span>
      ),
    },
    {
      key: 'ready',
      header: 'Ready at',
      render: (job) => <span className="text-sm text-slate-400">{formatDateTime(job.readyAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (job) => (
        <div className="flex flex-wrap justify-end gap-2">
          <Link
            href={`/jobs/${job.id}`}
            className="inline-flex items-center rounded-full border border-white/10 px-3 py-1.5 text-sm text-slate-200 transition hover:bg-white/[0.06]"
          >
            Details
          </Link>
          {onDispatch ? (
            <Button
              type="button"
              size="sm"
              className="bg-[#8ef58a] text-[#09111f] hover:bg-[#74db71]"
              onClick={() => onDispatch(job.id)}
            >
              Dispatch
            </Button>
          ) : null}
          {onCancel ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
              onClick={() => onCancel(job.id)}
            >
              Cancel
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return <DataTable columns={columns} rows={jobs} rowKey={(job) => job.id} />;
}
