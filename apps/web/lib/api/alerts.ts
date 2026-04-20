import type { AlertDto, PaginatedResponse } from './types';

import { apiClient } from './client';

export function fetchAlerts(params?: { page?: number; pageSize?: number }) {
  return apiClient.get<PaginatedResponse<AlertDto>>('/api/alerts', params);
}

export function resolveAlert(alertId: string) {
  return apiClient.post<AlertDto>(`/api/alerts/${alertId}/resolve`);
}
