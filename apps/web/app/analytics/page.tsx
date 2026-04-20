'use client';

import { AppPageHeader } from '@/components/common/app-page-header';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/common/loading-state';
import { AnalyticsKpis } from '@/components/analytics/analytics-kpis';
import { JobsChart } from '@/components/analytics/jobs-chart';
import { PrinterUptimeChart } from '@/components/analytics/printer-uptime-chart';
import { useAnalyticsSummary } from '@/hooks/use-analytics-summary';

export default function AnalyticsPage(): React.JSX.Element {
  const { summary, printers, jobs, error, isLoading, refetch } = useAnalyticsSummary();

  if (isLoading) {
    return <LoadingState title="Carregando analytics" />;
  }

  if (error || !summary || !jobs) {
    return <ErrorState onRetry={() => void refetch()} description={error?.message} />;
  }

  return (
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="Analytics"
        title="Fleet analytics"
        description="KPIs, throughput, taxa de sucesso, uptime por impressora, tempo ocioso, falhas por categoria e horas impressas calculadas a partir dos registros reais do banco."
      />

      <AnalyticsKpis summary={summary} />

      <JobsChart analytics={jobs} />

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div>
          <h2 className="mb-4 text-xl font-semibold text-white">Printer uptime</h2>
          <PrinterUptimeChart data={printers} />
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#0b1220]/85 p-6">
          <h2 className="text-xl font-semibold text-white">Printer metrics</h2>
          <div className="mt-5 space-y-3">
            {printers.map((printer) => (
              <div key={printer.printerId} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-white">{printer.name}</p>
                    <p className="mt-1 text-sm text-slate-400">{printer.status}</p>
                  </div>
                  <div className="text-right text-sm text-slate-300">
                    <p>{printer.uptimePercent}% uptime</p>
                    <p>{printer.hoursPrinted.toFixed(1)}h printed</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
