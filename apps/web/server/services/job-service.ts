import type {
  AssignJobInput,
  CancelJobInput,
  CreateJobInput,
  RequeueJobInput,
  UpdateJobInput,
} from '@print-farm/shared';

import { toJobDto } from '../mappers/job-mapper';
import { assertJobTransition } from '../policies/job-transition-policy';
import { jobRepository } from '../repositories/job-repository';
import { queueRepository } from '../repositories/queue-repository';

import { ConflictError, NotFoundError } from '@/lib/errors';

import { auditLogService } from './audit-log-service';
import { eligibilityService } from './eligibility-service';
import { queueService } from './queue-service';

export const jobService = {
  async list(args: {
    organizationId: string;
    page: number;
    pageSize: number;
    skip: number;
    take: number;
    status?: Parameters<typeof jobRepository.findMany>[0]['status'] | undefined;
    priority?: Parameters<typeof jobRepository.findMany>[0]['priority'] | undefined;
    printerId?: string | null | undefined;
    search?: string | undefined;
  }) {
    const filters = {
      organizationId: args.organizationId,
      skip: args.skip,
      take: args.take,
      ...(args.status !== undefined ? { status: args.status } : {}),
      ...(args.priority !== undefined ? { priority: args.priority } : {}),
      ...(args.printerId !== undefined ? { printerId: args.printerId } : {}),
      ...(args.search !== undefined ? { search: args.search } : {}),
    };

    const [items, total] = await Promise.all([
      jobRepository.findMany(filters),
      jobRepository.count({
        organizationId: args.organizationId,
        ...(args.status !== undefined ? { status: args.status } : {}),
        ...(args.priority !== undefined ? { priority: args.priority } : {}),
        ...(args.printerId !== undefined ? { printerId: args.printerId } : {}),
        ...(args.search !== undefined ? { search: args.search } : {}),
      }),
    ]);

    return {
      items: items.map(toJobDto),
      page: args.page,
      pageSize: args.pageSize,
      total,
    };
  },

  async create(args: {
    organizationId: string;
    actorUserId?: string | null;
    input: CreateJobInput;
  }) {
    const createData = {
      organizationId: args.organizationId,
      projectId: args.input.projectId ?? null,
      fileAssetId: args.input.fileAssetId ?? null,
      printProfileId: args.input.printProfileId ?? null,
      createdById: args.input.createdById ?? args.actorUserId ?? args.input.createdById,
      printerId: args.input.printerId ?? null,
      title: args.input.title,
      quantity: args.input.quantity,
      priority: args.input.priority,
      status: 'DRAFT' as const,
      ...(args.input.requiredMaterial !== undefined
        ? { requiredMaterial: args.input.requiredMaterial }
        : {}),
      requiresAms: args.input.requiresAms,
      ...(args.input.requiredNozzleMm !== undefined
        ? { requiredNozzleMm: args.input.requiredNozzleMm }
        : {}),
      ...(args.input.minBuildVolumeXMm !== undefined
        ? { minBuildVolumeXMm: args.input.minBuildVolumeXMm }
        : {}),
      ...(args.input.minBuildVolumeYMm !== undefined
        ? { minBuildVolumeYMm: args.input.minBuildVolumeYMm }
        : {}),
      ...(args.input.minBuildVolumeZMm !== undefined
        ? { minBuildVolumeZMm: args.input.minBuildVolumeZMm }
        : {}),
      ...(args.input.requestedStartAt !== undefined
        ? { requestedStartAt: args.input.requestedStartAt }
        : {}),
    };

    const job = await jobRepository.create(createData);

    let nextStatus: 'QUEUED' | 'READY' = 'QUEUED';

    if (job.printerId) {
      const eligibility = await eligibilityService.evaluateJobAgainstPrinter({
        organizationId: args.organizationId,
        printerId: job.printerId,
        job,
      });

      if (eligibility.eligible) {
        nextStatus = 'READY';
      }
    }

    const queueEntry = await queueService.enqueueJob({
      organizationId: args.organizationId,
      jobId: job.id,
      printerId: job.printerId,
      priority: job.priority,
      queueLabel: job.printerId ? 'Assigned printer queue' : 'Global dispatch queue',
    });

    const updatedJob = await jobRepository.update(job.id, {
      status: nextStatus,
      readyAt: nextStatus === 'READY' ? new Date() : null,
    });

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'job.created',
      resourceType: 'job',
      resourceId: updatedJob.id,
      metadata: {
        queueEntryId: queueEntry.id,
        status: updatedJob.status,
      },
    });

    return {
      job: updatedJob,
      queueEntry,
    };
  },

  async getById(organizationId: string, jobId: string) {
    const job = await jobRepository.findById(organizationId, jobId);

    if (!job) {
      throw new NotFoundError('Job not found');
    }

    return job;
  },

  async update(args: {
    organizationId: string;
    jobId: string;
    actorUserId?: string | null;
    input: UpdateJobInput;
  }) {
    await this.getById(args.organizationId, args.jobId);
    const updateData = {
      ...(args.input.projectId !== undefined ? { projectId: args.input.projectId } : {}),
      ...(args.input.fileAssetId !== undefined ? { fileAssetId: args.input.fileAssetId } : {}),
      ...(args.input.printProfileId !== undefined
        ? { printProfileId: args.input.printProfileId }
        : {}),
      ...(args.input.title !== undefined ? { title: args.input.title } : {}),
      ...(args.input.quantity !== undefined ? { quantity: args.input.quantity } : {}),
      ...(args.input.priority !== undefined ? { priority: args.input.priority } : {}),
      ...(args.input.status !== undefined ? { status: args.input.status } : {}),
      ...(args.input.printerId !== undefined ? { printerId: args.input.printerId } : {}),
      ...(args.input.requiredMaterial !== undefined
        ? { requiredMaterial: args.input.requiredMaterial }
        : {}),
      ...(args.input.requiresAms !== undefined ? { requiresAms: args.input.requiresAms } : {}),
      ...(args.input.requiredNozzleMm !== undefined
        ? { requiredNozzleMm: args.input.requiredNozzleMm }
        : {}),
      ...(args.input.minBuildVolumeXMm !== undefined
        ? { minBuildVolumeXMm: args.input.minBuildVolumeXMm }
        : {}),
      ...(args.input.minBuildVolumeYMm !== undefined
        ? { minBuildVolumeYMm: args.input.minBuildVolumeYMm }
        : {}),
      ...(args.input.minBuildVolumeZMm !== undefined
        ? { minBuildVolumeZMm: args.input.minBuildVolumeZMm }
        : {}),
      ...(args.input.requestedStartAt !== undefined
        ? { requestedStartAt: args.input.requestedStartAt }
        : {}),
    };
    const job = await jobRepository.update(args.jobId, updateData);

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'job.updated',
      resourceType: 'job',
      resourceId: job.id,
      metadata: updateData,
    });

    return job;
  },

  async assign(args: {
    organizationId: string;
    jobId: string;
    actorUserId?: string | null;
    input: AssignJobInput;
  }) {
    const job = await this.getById(args.organizationId, args.jobId);

    if (!args.input.printerId) {
      const updated = await jobRepository.update(job.id, {
        printerId: null,
        status: 'QUEUED',
        readyAt: null,
      });

      await auditLogService.create({
        organizationId: args.organizationId,
        userId: args.actorUserId,
        action: 'job.assigned_printer',
        resourceType: 'job',
        resourceId: job.id,
        metadata: {
          printerId: null,
        },
      });

      return updated;
    }

    const eligibility = await eligibilityService.evaluateJobAgainstPrinter({
      organizationId: args.organizationId,
      printerId: args.input.printerId,
      job,
    });

    if (!eligibility.eligible) {
      throw new ConflictError('Printer is not eligible for this job', eligibility);
    }

    const updated = await jobRepository.update(job.id, {
      printerId: args.input.printerId,
      status: 'READY',
      readyAt: new Date(),
    });

    const latestQueueEntry = await queueRepository.findLatestForJob(job.id);
    if (latestQueueEntry) {
      await queueRepository.update(latestQueueEntry.id, {
        printerId: args.input.printerId,
        queueLabel: 'Assigned printer queue',
      });
    }

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'job.assigned_printer',
      resourceType: 'job',
      resourceId: job.id,
      metadata: {
        printerId: args.input.printerId,
      },
    });

    return updated;
  },

  async requeue(args: {
    organizationId: string;
    jobId: string;
    actorUserId?: string | null;
    input: RequeueJobInput;
  }) {
    const job = await this.getById(args.organizationId, args.jobId);
    assertJobTransition(job.status, 'QUEUED');

    const updated = await jobRepository.update(job.id, {
      status: 'QUEUED',
      printerId: args.input.printerId ?? job.printerId,
      readyAt: null,
      failedAt: null,
      canceledAt: null,
    });

    await queueService.enqueueJob({
      organizationId: args.organizationId,
      jobId: job.id,
      printerId: args.input.printerId ?? job.printerId,
      priority: args.input.priority ?? job.priority,
      queueLabel:
        args.input.queueLabel ??
        ((args.input.printerId ?? job.printerId) ? 'Assigned printer queue' : 'Global dispatch queue'),
      ...(args.input.notes !== undefined ? { notes: args.input.notes } : {}),
    });

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'job.requeued',
      resourceType: 'job',
      resourceId: job.id,
      metadata: args.input,
    });

    return updated;
  },

  async cancel(args: {
    organizationId: string;
    jobId: string;
    actorUserId?: string | null;
    input: CancelJobInput;
  }) {
    const job = await this.getById(args.organizationId, args.jobId);
    assertJobTransition(job.status, 'CANCELED');

    const updated = await jobRepository.update(job.id, {
      status: 'CANCELED',
      canceledAt: new Date(),
    });

    const latestQueueEntry = await queueRepository.findLatestForJob(job.id);
    if (latestQueueEntry && !latestQueueEntry.cancelledAt) {
      await queueRepository.update(latestQueueEntry.id, {
        cancelledAt: new Date(),
      });
    }

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'job.canceled',
      resourceType: 'job',
      resourceId: job.id,
      metadata: args.input,
    });

    return updated;
  },
};
