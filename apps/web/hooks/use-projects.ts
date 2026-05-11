'use client';
import { fetchProjects } from '@/lib/api/projects';
import { useApiQuery } from './use-api-query';
import type { PaginatedResponse, ProjectSummaryDto } from '@/lib/api/types';

export function useProjects(params?: { page?: number; pageSize?: number; search?: string }) {
  return useApiQuery<PaginatedResponse<ProjectSummaryDto>>(
    `projects:${params?.search ?? ''}`,
    () => fetchProjects(params),
  );
}
