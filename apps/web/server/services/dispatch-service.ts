import { assertJobTransition } from '../policies/job-transition-policy';
import { enqueueDispatchJob } from '../queue/dispatch-queue';
import { jobRepository } from '../repositories/job-repository';
import { queueRepository } from '../repositories/queue-repository';

import { NotFoundError } from '@/lib/errors';

import { auditLogService } from './audit-log-service';

export const dispatchService = {
  async dispatchJob(args: {
    organizationId: string;
    jobId: string;
    actorUserId?: string | null;
  }) {
    const job = await jobRepository.findById(args.organizationId, args.jobId);

    if (!job) {
      throw new NotFoundError('Job not found');
    }

    assertJobTransition(job.status, 'DISPATCHING');

    const queueEntry = await queueRepository.findLatestForJob(job.id);

    if (!queueEntry) {
      throw new NotFoundError('Queue entry not found for job');
    }

    const updatedJob = await jobRepository.update(job.id, {
      status: 'DISPATCHING',
    });

    await enqueueDispatchJob({
      jobId: job.id,
      queueEntryId: queueEntry.id,
    });

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'job.dispatch_requested',
      resourceType: 'job',
      resourceId: job.id,
      metadata: {
        queueEntryId: queueEntry.id,
      },
    });

    return updatedJob;
  },
};
