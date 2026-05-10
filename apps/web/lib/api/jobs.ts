import type { AssignJobInput, CancelJobInput, QueuePriority, RequeueJobInput } from '@print-farm/shared';

import type { JobDetailsDto, JobSummaryDto, PaginatedResponse, PrinterSummaryDto } from './types';

import { apiClient } from './client';

export interface JobsListParams {
  page?: number;
  pageSize?: number;
  status?: string;
  priority?: string;
  printerId?: string | null;
  search?: string;
}

export interface CreateJobPayload {
  title: string;
  priority?: QueuePriority;
  printerId?: string | null;
  quantity?: number;
}

export function createJob(payload: CreateJobPayload) {
  return apiClient.post<{ job: JobSummaryDto; queueEntry: unknown }>('/api/jobs', payload);
}

export function fetchJobs(params?: JobsListParams) {
  return apiClient.get<PaginatedResponse<JobSummaryDto>>('/api/jobs', params);
}

export function fetchJob(jobId: string) {
  return apiClient.get<JobDetailsDto>(`/api/jobs/${jobId}`);
}

export function assignJob(jobId: string, input: AssignJobInput) {
  return apiClient.post<JobDetailsDto>(`/api/jobs/${jobId}/assign`, input);
}

export function requeueJob(jobId: string, input: RequeueJobInput) {
  return apiClient.post<JobDetailsDto>(`/api/jobs/${jobId}/requeue`, input);
}

export function cancelJob(jobId: string, input: CancelJobInput) {
  return apiClient.post<JobDetailsDto>(`/api/jobs/${jobId}/cancel`, input);
}

export function dispatchJob(jobId: string) {
  return apiClient.post<JobDetailsDto>(`/api/jobs/${jobId}/dispatch`);
}

export function fetchAssignablePrinters() {
  return apiClient.get<PaginatedResponse<PrinterSummaryDto>>('/api/printers', {
    page: 1,
    pageSize: 100,
  });
}
