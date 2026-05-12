import type { FilamentDto, PaginatedResponse } from './types';

import { apiClient } from './client';

export function fetchFilaments(params?: { page?: number; pageSize?: number }) {
  return apiClient.get<PaginatedResponse<FilamentDto>>('/api/filaments', params);
}

export function fetchFilament(filamentId: string) {
  return apiClient.get<FilamentDto>(`/api/filaments/${filamentId}`);
}

export function createFilament(body: {
  brand: string;
  name: string;
  material: string;
  colorHex: string;
  spoolWeightGrams: number;
  remainingWeightGrams: number;
  pricePerGram: number;
}) {
  return apiClient.post<FilamentDto>('/api/filaments', body);
}

export function updateFilament(
  filamentId: string,
  body: Partial<Parameters<typeof createFilament>[0]>,
) {
  return apiClient.patch<FilamentDto>(`/api/filaments/${filamentId}`, body);
}

// Note: DELETE returns 204 (no JSON). Use raw fetch in the UI component.
