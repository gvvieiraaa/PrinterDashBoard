'use client';

import { useMemo } from 'react';

import {
  autoAssignQueue,
  cancelQueueEntry,
  fetchQueue,
  reorderQueue,
  updateQueueEntry,
  type QueueListParams,
} from '@/lib/api/queue';
import type { PaginatedResponse, QueueEntrySummaryDto } from '@/lib/api/types';
import type { PatchQueueEntryInput, ReorderQueueInput } from '@print-farm/shared';

import { useApiQuery } from './use-api-query';

export function useQueue(params: QueueListParams) {
  const key = useMemo(() => JSON.stringify(params), [params]);
  const query = useApiQuery<PaginatedResponse<QueueEntrySummaryDto>>(key, () => fetchQueue(params));

  return useMemo(
    () => ({
      ...query,
      reorder: async (input: ReorderQueueInput) => {
        await reorderQueue(input);
        await query.refetch();
      },
      autoAssign: async () => {
        await autoAssignQueue();
        await query.refetch();
      },
      update: async (id: string, data: PatchQueueEntryInput) => {
        await updateQueueEntry(id, data);
        await query.refetch();
      },
      cancel: async (id: string) => {
        await cancelQueueEntry(id);
        await query.refetch();
      },
    }),
    [query],
  );
}
