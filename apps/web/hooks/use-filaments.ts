'use client';

import { useMemo } from 'react';

import { fetchFilaments } from '@/lib/api/filaments';
import type { FilamentDto, PaginatedResponse } from '@/lib/api/types';

import { useApiQuery } from './use-api-query';

export function useFilaments(params?: { page?: number; pageSize?: number }) {
  const key = useMemo(() => JSON.stringify({ filaments: params }), [params]);
  return useApiQuery<PaginatedResponse<FilamentDto>>(key, () => fetchFilaments(params));
}
