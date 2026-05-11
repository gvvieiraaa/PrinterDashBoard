'use client';
import { fetchProduct } from '@/lib/api/products';
import { useApiQuery } from './use-api-query';
import type { ProductDto } from '@/lib/api/types';

export function useProduct(id: string) {
  return useApiQuery<ProductDto>(`product:${id}`, () => fetchProduct(id));
}
