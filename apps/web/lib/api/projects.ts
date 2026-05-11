import type { ProjectSummaryDto, PaginatedResponse } from './types';
import { apiClient } from './client';

export function fetchProjects(params?: { page?: number; pageSize?: number; search?: string }) {
  return apiClient.get<PaginatedResponse<ProjectSummaryDto>>('/api/projects', params);
}

export function fetchProjectFiles(projectId: string) {
  return apiClient.get<{ id: string; name: string; mimeType: string; sizeBytes: number }[]>(`/api/projects/${projectId}/files`);
}
