'use client';

import { useMemo } from 'react';

import { fetchJobs, type JobsListParams } from '@/lib/api/jobs';
import type { JobSummaryDto, PaginatedResponse } from '@/lib/api/types';

import { useApiQuery } from './use-api-query';

export function useJobs(params: JobsListParams) {
  const key = useMemo(() => JSON.stringify(params), [params]);

  return useApiQuery<PaginatedResponse<JobSummaryDto>>(key, () => fetchJobs(params));
}
