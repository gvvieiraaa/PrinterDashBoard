'use client';

import { fetchDashboardOverview } from '@/lib/api/analytics';
import type { DashboardOverviewDto } from '@/lib/api/types';

import { useApiQuery } from './use-api-query';

export function useDashboardOverview() {
  return useApiQuery<DashboardOverviewDto>('dashboard:overview', fetchDashboardOverview);
}
