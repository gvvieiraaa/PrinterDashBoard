'use client';

import { useMemo } from 'react';

import { fetchPrinters, type PrinterListParams } from '@/lib/api/printers';
import type { PaginatedResponse, PrinterSummaryDto } from '@/lib/api/types';

import { useApiQuery } from './use-api-query';

export function usePrinters(params: PrinterListParams) {
  const key = useMemo(() => JSON.stringify(params), [params]);

  return useApiQuery<PaginatedResponse<PrinterSummaryDto>>(key, () => fetchPrinters(params));
}
