'use client';
import { fetchProducts } from '@/lib/api/products';
import { useApiQuery } from './use-api-query';
import type { PaginatedResponse, ProductDto } from '@/lib/api/types';

export function useProducts(params?: { page?: number; pageSize?: number }) {
  return useApiQuery<PaginatedResponse<ProductDto>>(
    `products:${params?.page ?? 1}:${params?.pageSize ?? 20}`,
    () => fetchProducts(params),
  );
}
