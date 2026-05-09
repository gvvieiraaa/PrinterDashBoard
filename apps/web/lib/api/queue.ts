import type { PatchQueueEntryInput, QueuePriority, ReorderQueueInput } from '@print-farm/shared';

import type { PaginatedResponse, QueueEntrySummaryDto } from './types';

import { apiClient } from './client';

export interface QueueListParams {
  page?: number;
  pageSize?: number;
  printerId?: string | null;
  priority?: QueuePriority;
  status?: string;
  material?: string;
  search?: string;
}

export function fetchQueue(params?: QueueListParams) {
  return apiClient.get<PaginatedResponse<QueueEntrySummaryDto>>('/api/queue', params);
}

export function reorderQueue(input: ReorderQueueInput) {
  return apiClient.post<QueueEntrySummaryDto[]>('/api/queue/reorder', input);
}

export function autoAssignQueue() {
  return apiClient.post<{ assignments: Array<{ queueEntryId: string; printerId: string }> }>(
    '/api/queue/auto-assign',
  );
}

export function updateQueueEntry(id: string, data: PatchQueueEntryInput) {
  return apiClient.patch<QueueEntrySummaryDto>(`/api/queue/${id}`, data);
}

export function cancelQueueEntry(id: string) {
  return apiClient.delete<{ success: boolean }>(`/api/queue/${id}`);
}
