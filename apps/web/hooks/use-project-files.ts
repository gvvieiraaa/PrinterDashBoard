'use client';
import { fetchProjectFiles } from '@/lib/api/projects';
import { useApiQuery } from './use-api-query';

export function useProjectFiles(projectId: string | null) {
  return useApiQuery<{ id: string; name: string; mimeType: string; sizeBytes: number }[]>(
    `project-files:${projectId ?? 'none'}`,
    () => (projectId ? fetchProjectFiles(projectId) : Promise.resolve([])),
  );
}
