import type { ProductDto, PaginatedResponse } from './types';
import { apiClient } from './client';

export function fetchProducts(params?: { page?: number; pageSize?: number }) {
  return apiClient.get<PaginatedResponse<ProductDto>>('/api/products', params);
}

export function fetchProduct(id: string) {
  return apiClient.get<ProductDto>(`/api/products/${id}`);
}

export function fetchScannedFiles() {
  return apiClient.get<Array<{ name: string; sizeBytes: number }>>('/api/files/scan');
}

export function createProduct(body: {
  name: string;
  description?: string | null;
  fileName: string;
  filamentId: string;
  weightGrams: number;
  estimatedPrintHours: number;
  estimatedLaborHours: number;
  suppliesCost: number;
  packagingCost: number;
}) {
  return apiClient.post<ProductDto>('/api/products', body);
}

export function updateProduct(id: string, body: Partial<Parameters<typeof createProduct>[0]>) {
  return apiClient.patch<ProductDto>(`/api/products/${id}`, body);
}

export function deleteProduct(id: string) {
  return apiClient.delete<void>(`/api/products/${id}`);
}

export function queueProduct(id: string, body: { quantity: number; priority: string; printerId?: string | null }) {
  return apiClient.post<{ id: string }>(`/api/products/${id}/queue`, body);
}
