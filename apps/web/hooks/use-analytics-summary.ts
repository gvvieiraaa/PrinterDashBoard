'use client';

import { useMemo } from 'react';

import { fetchAnalyticsSummary, fetchJobAnalytics, fetchPrinterAnalytics } from '@/lib/api/analytics';
import type { AnalyticsSummaryDto, JobAnalyticsDto, PrinterAnalyticsDto } from '@/lib/api/types';

import { useApiQuery } from './use-api-query';

export function useAnalyticsSummary() {
  const summary = useApiQuery<AnalyticsSummaryDto>('analytics:summary', fetchAnalyticsSummary);
  const printers = useApiQuery<PrinterAnalyticsDto[]>('analytics:printers', fetchPrinterAnalytics);
  const jobs = useApiQuery<JobAnalyticsDto>('analytics:jobs', fetchJobAnalytics);

  return useMemo(
    () => ({
      summary: summary.data,
      printers: printers.data ?? [],
      jobs: jobs.data,
      error: summary.error ?? printers.error ?? jobs.error,
      isLoading: summary.isLoading || printers.isLoading || jobs.isLoading,
      refetch: async () => {
        await Promise.all([summary.refetch(), printers.refetch(), jobs.refetch()]);
      },
    }),
    [jobs, printers, summary],
  );
}
