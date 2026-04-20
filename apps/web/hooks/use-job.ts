'use client';

import { useMemo } from 'react';

import {
  assignJob,
  cancelJob,
  dispatchJob,
  fetchAssignablePrinters,
  fetchJob,
  requeueJob,
} from '@/lib/api/jobs';
import type { AssignJobInput, CancelJobInput, RequeueJobInput } from '@print-farm/shared';

import type { JobDetailsDto, PrinterSummaryDto, PaginatedResponse } from '@/lib/api/types';

import { useApiQuery } from './use-api-query';

export function useJob(jobId: string) {
  const job = useApiQuery<JobDetailsDto>(`job:${jobId}`, () => fetchJob(jobId));
  const printers = useApiQuery<PaginatedResponse<PrinterSummaryDto>>('assignable-printers', fetchAssignablePrinters);

  return useMemo(
    () => ({
      job: job.data,
      printers: printers.data?.items ?? [],
      error: job.error ?? printers.error,
      isLoading: job.isLoading || printers.isLoading,
      refetch: async () => {
        await Promise.all([job.refetch(), printers.refetch()]);
      },
      assign: async (input: AssignJobInput) => {
        await assignJob(jobId, input);
        await job.refetch();
      },
      requeue: async (input: RequeueJobInput) => {
        await requeueJob(jobId, input);
        await job.refetch();
      },
      cancel: async (input: CancelJobInput) => {
        await cancelJob(jobId, input);
        await job.refetch();
      },
      dispatch: async () => {
        await dispatchJob(jobId);
        await job.refetch();
      },
    }),
    [job, jobId, printers],
  );
}
