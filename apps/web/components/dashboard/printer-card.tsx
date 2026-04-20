'use client';

import { Card, CardContent } from '@print-farm/ui';
import { AlertTriangle, Box, Clock3, Layers3 } from 'lucide-react';

import type { DashboardOverviewDto } from '@/lib/api/types';
import { formatPercentage } from '@/lib/utils';

import { PrinterStatusBadge } from '../printers/printer-status-badge';

type DashboardPrinter = DashboardOverviewDto['printers'][number];

export function PrinterCard({
  printer,
}: {
  printer: DashboardPrinter;
}): React.JSX.Element {
  const snapshot = printer.snapshots[0];
  const currentJob = printer.jobs[0];

  return (
    <Card className="border-white/10 bg-[#0b1220]/85 shadow-2xl shadow-black/20">
      <CardContent className="space-y-5 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-white">{printer.name}</h3>
            <p className="mt-1 text-sm text-slate-400">{printer.model}</p>
          </div>
          <PrinterStatusBadge status={printer.status} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Progress</p>
            <p className="mt-2 text-2xl font-semibold text-white">
              {formatPercentage(snapshot?.progressPercent ?? null)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-500">ETA</p>
            <p className="mt-2 text-sm font-medium text-white">
              {currentJob ? 'Unavailable from connector data' : 'No active job'}
            </p>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/8 bg-white/[0.03] p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-slate-500">
            <Layers3 className="h-3.5 w-3.5" />
            Current job
          </div>
          <p className="text-base font-semibold text-white">{currentJob?.title ?? 'No active job'}</p>
          <p className="text-sm text-slate-400">
            {currentJob?.fileAsset?.name ?? 'Waiting for assignment'}
          </p>
        </div>

        <div className="grid gap-3 text-sm text-slate-300 sm:grid-cols-3">
          <div className="flex items-center gap-2 rounded-2xl border border-white/8 bg-white/[0.03] px-3 py-2">
            <AlertTriangle className="h-4 w-4 text-amber-300" />
            {printer.alerts.length} alerts
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-white/8 bg-white/[0.03] px-3 py-2">
            <Clock3 className="h-4 w-4 text-sky-300" />
            {snapshot?.connected ? 'Connected' : 'Offline'}
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-white/8 bg-white/[0.03] px-3 py-2">
            <Box className="h-4 w-4 text-violet-300" />
            {printer.supportedMaterials.join(', ')}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
