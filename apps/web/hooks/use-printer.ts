'use client';

import { useMemo } from 'react';

import {
  fetchPrinter,
  fetchPrinterEvents,
  fetchPrinterSnapshots,
} from '@/lib/api/printers';
import type { PrinterDetailsDto, PrinterEventDto, PrinterSnapshotDto } from '@/lib/api/types';

import { useApiQuery } from './use-api-query';

export function usePrinter(printerId: string) {
  const detail = useApiQuery<PrinterDetailsDto>(`printer:${printerId}`, () => fetchPrinter(printerId));
  const events = useApiQuery<PrinterEventDto[]>(
    `printer:${printerId}:events`,
    () => fetchPrinterEvents(printerId, { page: 1, pageSize: 20 }),
  );
  const snapshots = useApiQuery<PrinterSnapshotDto[]>(
    `printer:${printerId}:snapshots`,
    () => fetchPrinterSnapshots(printerId, { page: 1, pageSize: 20 }),
  );

  return useMemo(
    () => ({
      printer: detail.data,
      events: events.data ?? [],
      snapshots: snapshots.data ?? [],
      error: detail.error ?? events.error ?? snapshots.error,
      isLoading: detail.isLoading || events.isLoading || snapshots.isLoading,
      refetch: async () => {
        await Promise.all([detail.refetch(), events.refetch(), snapshots.refetch()]);
      },
    }),
    [detail, events, snapshots],
  );
}
