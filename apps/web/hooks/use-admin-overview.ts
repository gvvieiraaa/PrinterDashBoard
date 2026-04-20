'use client';

import { fetchAdminOverview } from '@/lib/api/connectors';
import type { AdminOverviewDto } from '@/lib/api/types';

import { useApiQuery } from './use-api-query';

export function useAdminOverview() {
  return useApiQuery<AdminOverviewDto>('admin:overview', fetchAdminOverview);
}
