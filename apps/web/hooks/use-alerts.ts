'use client';

import { useMemo } from 'react';

import { fetchAlerts, resolveAlert } from '@/lib/api/alerts';
import type { AlertDto, PaginatedResponse } from '@/lib/api/types';

import { useApiQuery } from './use-api-query';

export function useAlerts(page = 1, pageSize = 20) {
  const query = useApiQuery<PaginatedResponse<AlertDto>>(
    `alerts:${page}:${pageSize}`,
    () => fetchAlerts({ page, pageSize }),
  );

  return useMemo(
    () => ({
      ...query,
      resolve: async (alertId: string) => {
        await resolveAlert(alertId);
        await query.refetch();
      },
    }),
    [query],
  );
}
