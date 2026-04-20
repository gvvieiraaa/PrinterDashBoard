'use client';

import { Activity, AlertTriangle, Clock3, Gauge } from 'lucide-react';

import type { AnalyticsSummaryDto } from '@/lib/api/types';
import { formatHours } from '@/lib/utils';

import { KpiCard } from '../dashboard/kpi-card';

export function AnalyticsKpis({
  summary,
}: {
  summary: AnalyticsSummaryDto;
}): React.JSX.Element {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label="Success rate"
        value={`${(summary.successRate * 100).toFixed(1)}%`}
        description="Completed vs failed jobs from persisted operational history."
        icon={Gauge}
      />
      <KpiCard
        label="Printed hours"
        value={formatHours(summary.printedHours)}
        description="Accumulated from completed jobs with start and end timestamps."
        icon={Clock3}
      />
      <KpiCard
        label="Printing now"
        value={summary.printingPrinters}
        description="Printers currently in active print state."
        icon={Activity}
      />
      <KpiCard
        label="Urgent queue"
        value={summary.queuedUrgent}
        description="Queue entries persisted with urgent priority."
        icon={AlertTriangle}
      />
    </div>
  );
}
