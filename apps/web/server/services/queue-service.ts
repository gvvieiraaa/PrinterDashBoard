import type { ReorderQueueInput } from '@print-farm/shared';
import type { QueuePriority } from '@prisma/client';

import { toQueueEntryDto } from '../mappers/queue-mapper';
import { jobRepository } from '../repositories/job-repository';
import { printerRepository } from '../repositories/printer-repository';
import { queueRepository } from '../repositories/queue-repository';

import { ConflictError, NotFoundError } from '@/lib/errors';

import { auditLogService } from './audit-log-service';
import { eligibilityService } from './eligibility-service';

export const queueService = {
  async list(args: {
    organizationId: string;
    page: number;
    pageSize: number;
    skip: number;
    take: number;
    printerId?: string | null | undefined;
    priority?: Parameters<typeof queueRepository.findMany>[0]['priority'] | undefined;
    jobStatus?: Parameters<typeof queueRepository.findMany>[0]['jobStatus'] | undefined;
    material?: string | undefined;
    search?: string | undefined;
  }) {
    const filters = {
      organizationId: args.organizationId,
      skip: args.skip,
      take: args.take,
      ...(args.printerId !== undefined ? { printerId: args.printerId } : {}),
      ...(args.priority !== undefined ? { priority: args.priority } : {}),
      ...(args.jobStatus !== undefined ? { jobStatus: args.jobStatus } : {}),
      ...(args.material !== undefined ? { material: args.material } : {}),
      ...(args.search !== undefined ? { search: args.search } : {}),
    };

    const [items, total] = await Promise.all([
      queueRepository.findMany(filters),
      queueRepository.count({
        organizationId: args.organizationId,
        ...(args.printerId !== undefined ? { printerId: args.printerId } : {}),
        ...(args.priority !== undefined ? { priority: args.priority } : {}),
        ...(args.jobStatus !== undefined ? { jobStatus: args.jobStatus } : {}),
        ...(args.material !== undefined ? { material: args.material } : {}),
        ...(args.search !== undefined ? { search: args.search } : {}),
      }),
    ]);

    return {
      items: items.map(toQueueEntryDto),
      page: args.page,
      pageSize: args.pageSize,
      total,
    };
  },

  async enqueueJob(args: {
    organizationId: string;
    jobId: string;
    printerId: string | null;
    priority: QueuePriority;
    queueLabel: string;
    notes?: string | null | undefined;
  }) {
    const position = await queueRepository.getNextPosition(args.organizationId, args.printerId);

    return queueRepository.create({
      organizationId: args.organizationId,
      jobId: args.jobId,
      printerId: args.printerId,
      priority: args.priority,
      position,
      queueLabel: args.queueLabel,
      notes: args.notes ?? null,
    });
  },

  async reorder(args: {
    organizationId: string;
    actorUserId?: string | null;
    input: ReorderQueueInput;
  }) {
    const updated = await queueRepository.reorder(args.input.entries);

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'queue.reordered',
      resourceType: 'queue',
      resourceId: args.input.printerId ?? 'global',
      metadata: args.input,
    });

    return updated;
  },

  async updateEntry(args: {
    organizationId: string;
    queueEntryId: string;
    actorUserId?: string | null;
    data: { priority?: QueuePriority; printerId?: string | null };
  }) {
    const entry = await queueRepository.findById(args.queueEntryId);

    if (!entry || entry.organizationId !== args.organizationId) {
      throw new NotFoundError('Queue entry not found');
    }

    const updated = await queueRepository.update(args.queueEntryId, {
      ...('priority' in args.data ? { priority: args.data.priority } : {}),
      ...('printerId' in args.data
        ? { printerId: args.data.printerId, source: 'MANUAL' }
        : {}),
    });

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'queue.entry.updated',
      resourceType: 'queue',
      resourceId: args.queueEntryId,
      metadata: args.data,
    });

    return toQueueEntryDto(updated);
  },

  async cancelEntry(args: {
    organizationId: string;
    queueEntryId: string;
    actorUserId?: string | null;
  }) {
    const entry = await queueRepository.findById(args.queueEntryId);

    if (!entry || entry.organizationId !== args.organizationId) {
      throw new NotFoundError('Queue entry not found');
    }

    await queueRepository.cancelEntry(args.queueEntryId);

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'queue.entry.cancelled',
      resourceType: 'queue',
      resourceId: args.queueEntryId,
      metadata: {},
    });

    return { success: true };
  },

  async autoAssign(args: { organizationId: string; actorUserId?: string | null }) {
    const queueEntries = await queueRepository.findMany({
      organizationId: args.organizationId,
      printerId: null,
      skip: 0,
      take: 100,
    });

    const printers = await printerRepository.findMany({
      organizationId: args.organizationId,
      skip: 0,
      take: 100,
    });

    const assignments: { queueEntryId: string; printerId: string }[] = [];

    for (const entry of queueEntries) {
      for (const printer of printers) {
        const result = await eligibilityService.evaluateJobAgainstPrinter({
          organizationId: args.organizationId,
          printerId: printer.id,
          job: entry.job,
        });

        if (!result.eligible) {
          continue;
        }

        await queueRepository.update(entry.id, {
          printerId: printer.id,
          queueLabel: `${printer.name} local queue`,
          source: 'AUTO_ASSIGN',
        });

        await jobRepository.update(entry.jobId, {
          printerId: printer.id,
          status: 'READY',
          readyAt: new Date(),
        });

        assignments.push({
          queueEntryId: entry.id,
          printerId: printer.id,
        });
        break;
      }
    }

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'queue.auto_assigned',
      resourceType: 'queue',
      resourceId: args.organizationId,
      metadata: {
        assignments,
      },
    });

    return {
      assignments,
    };
  },

  async lockNextEntry(args: {
    organizationId: string;
    connectorNodeId: string;
    printerId?: string | null | undefined;
    lockDurationMs?: number | undefined;
  }) {
    const nextEntry = await queueRepository.findNextDispatchCandidate(
      args.organizationId,
      args.printerId,
    );

    if (!nextEntry) {
      return null;
    }

    if (nextEntry.lockedAt && nextEntry.lockExpiresAt && nextEntry.lockExpiresAt > new Date()) {
      throw new ConflictError('Queue entry is already locked');
    }

    const lockExpiresAt = new Date(Date.now() + (args.lockDurationMs ?? 60_000));

    return queueRepository.update(nextEntry.id, {
      lockedAt: new Date(),
      lockExpiresAt,
      lockedByConnectorNodeId: args.connectorNodeId,
    });
  },

  async lockEntry(args: {
    queueEntryId: string;
    connectorNodeId: string;
    lockDurationMs?: number | undefined;
  }) {
    const entry = await queueRepository.findById(args.queueEntryId);

    if (!entry) {
      throw new NotFoundError('Queue entry not found');
    }

    if (entry.lockedAt && entry.lockExpiresAt && entry.lockExpiresAt > new Date()) {
      throw new ConflictError('Queue entry is already locked');
    }

    const lockExpiresAt = new Date(Date.now() + (args.lockDurationMs ?? 60_000));

    return queueRepository.lock(args.queueEntryId, {
      lockedAt: new Date(),
      lockExpiresAt,
      lockedByConnectorNodeId: args.connectorNodeId,
    });
  },

  async markDispatched(queueEntryId: string, connectorNodeId: string) {
    return queueRepository.update(queueEntryId, {
      dispatchedAt: new Date(),
      lockedByConnectorNodeId: connectorNodeId,
    });
  },

  async markCompleted(queueEntryId: string) {
    return queueRepository.update(queueEntryId, {
      completedAt: new Date(),
      lockExpiresAt: null,
    });
  },

  async clearLock(queueEntryId: string) {
    return queueRepository.update(queueEntryId, {
      lockedAt: null,
      lockExpiresAt: null,
      lockedByConnectorNodeId: null,
    });
  },
};
