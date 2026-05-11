import type { PrintProfileDetailDto, PaginatedResponse } from './types';
import { apiClient } from './client';

export function fetchPrintProfiles(params?: { page?: number; pageSize?: number }) {
  return apiClient.get<PaginatedResponse<PrintProfileDetailDto>>('/api/print-profiles', params);
}
