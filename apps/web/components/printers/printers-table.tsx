'use client';

import Link from 'next/link';

import type { PrinterSummaryDto } from '@/lib/api/types';
import { formatPercentage } from '@/lib/utils';

import { DataTable, type DataTableColumn } from '../common/data-table';
import { PrinterStatusBadge } from './printer-status-badge';

const columns: DataTableColumn<PrinterSummaryDto>[] = [
  {
    key: 'name',
    header: 'Printer',
    render: (printer) => (
      <div>
        <p className="font-semibold text-white">{printer.name}</p>
        <p className="mt-1 text-sm text-slate-400">{printer.model}</p>
      </div>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    render: (printer) => <PrinterStatusBadge status={printer.status} />,
  },
  {
    key: 'progress',
    header: 'Progress',
    render: (printer) => (
      <div className="text-sm text-slate-300">
        {formatPercentage(printer.snapshots[0]?.progressPercent ?? null)}
      </div>
    ),
  },
  {
    key: 'materials',
    header: 'Materials',
    render: (printer) => (
      <div className="max-w-xs text-sm text-slate-300">{printer.supportedMaterials.join(', ')}</div>
    ),
  },
  {
    key: 'location',
    header: 'Location',
    render: (printer) => (
      <div className="text-sm text-slate-300">{printer.location?.name ?? 'Unassigned'}</div>
    ),
  },
  {
    key: 'actions',
    header: 'Actions',
    className: 'text-right',
    render: (printer) => (
      <Link
        href={`/printers/${printer.id}`}
        className="text-sm font-medium text-[#8ef58a] transition hover:text-[#bafab7]"
      >
        Open details
      </Link>
    ),
  },
];

export function PrintersTable({
  printers,
}: {
  printers: PrinterSummaryDto[];
}): React.JSX.Element {
  return <DataTable columns={columns} rows={printers} rowKey={(printer) => printer.id} />;
}
