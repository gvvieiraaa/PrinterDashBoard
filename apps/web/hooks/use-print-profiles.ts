'use client';
import { fetchPrintProfiles } from '@/lib/api/print-profiles';
import { useApiQuery } from './use-api-query';
import type { PaginatedResponse, PrintProfileDetailDto } from '@/lib/api/types';

export function usePrintProfiles() {
  return useApiQuery<PaginatedResponse<PrintProfileDetailDto>>(
    'print-profiles',
    () => fetchPrintProfiles({ pageSize: 100 }),
  );
}
