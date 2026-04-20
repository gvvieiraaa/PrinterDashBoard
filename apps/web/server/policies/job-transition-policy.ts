import type { JobStatus } from '@prisma/client';

import { ConflictError } from '@/lib/errors';

const allowedTransitions: Record<JobStatus, JobStatus[]> = {
  DRAFT: ['QUEUED', 'READY', 'CANCELED'],
  QUEUED: ['READY', 'DISPATCHING', 'CANCELED'],
  READY: ['DISPATCHING', 'QUEUED', 'CANCELED'],
  DISPATCHING: ['PRINTING', 'FAILED', 'QUEUED', 'CANCELED'],
  PRINTING: ['PAUSED', 'COMPLETED', 'FAILED', 'CANCELED'],
  PAUSED: ['PRINTING', 'CANCELED', 'FAILED'],
  COMPLETED: [],
  FAILED: ['QUEUED', 'CANCELED'],
  CANCELED: [],
};

export function assertJobTransition(current: JobStatus, next: JobStatus): void {
  if (!allowedTransitions[current].includes(next)) {
    throw new ConflictError(`Job cannot transition from ${current} to ${next}`);
  }
}
