'use client';

import type { AnalyticsSummaryDto } from '@/lib/api/types';
import { formatHours } from '@/lib/utils';

function AnalyticsKpiCard({
  label,
  value,
  description,
}: {
  label: string;
  value: string | number;
  description: string;
}): React.JSX.Element {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0b1220]/85 p-5">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">
        {label}
      </p>
      <p className="mt-4 text-4xl font-semibold tracking-tight text-white">
        {value}
      </p>
      <p className="mt-2 text-sm text-slate-400">{description}</p>
    </div>
  );
}

export function AnalyticsKpis({
  summary,
}: {
  summary: AnalyticsSummaryDto;
}): React.JSX.Element {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <AnalyticsKpiCard
        label="Success rate"
        value={`${(summary.successRate * 100).toFixed(1)}%`}
        description="Completed vs failed jobs from persisted operational history."
      />
      <AnalyticsKpiCard
        label="Printed hours"
        value={formatHours(summary.printedHours)}
        description="Accumulated from completed jobs with start and end timestamps."
      />
      <AnalyticsKpiCard
        label="Printing now"
        value={summary.printingPrinters}
        description="Printers currently in active print state."
      />
      <AnalyticsKpiCard
        label="Urgent queue"
        value={summary.queuedUrgent}
        description="Queue entries persisted with urgent priority."
      />
    </div>
  );
}
