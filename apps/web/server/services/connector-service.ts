import type {
  ConnectorHeartbeatDto,
  ConnectorJobResultInput,
  ConnectorRegisterInput,
  PrinterSnapshotInput,
} from '@print-farm/shared';
import type { Prisma } from '@prisma/client';

import { connectorRepository } from '../repositories/connector-repository';
import { jobRepository } from '../repositories/job-repository';
import { printerRepository } from '../repositories/printer-repository';
import { queueRepository } from '../repositories/queue-repository';

import { NotFoundError } from '@/lib/errors';

import { auditLogService } from './audit-log-service';
import { queueService } from './queue-service';

export const connectorService = {
  list(organizationId: string) {
    return connectorRepository.findMany(organizationId);
  },

  async register(args: {
    actorUserId?: string | null;
    input: ConnectorRegisterInput;
  }) {
    const connector = await connectorRepository.register({
      organizationId: args.input.organizationId,
      name: args.input.name,
      version: args.input.version,
      host: args.input.host ?? null,
      status: 'ONLINE',
    });

    await auditLogService.create({
      organizationId: args.input.organizationId,
      userId: args.actorUserId,
      action: 'connector.registered',
      resourceType: 'connector',
      resourceId: connector.id,
      metadata: {
        version: connector.version,
        host: connector.host,
      },
    });

    return connector;
  },

  async heartbeat(input: ConnectorHeartbeatDto & { organizationId: string }) {
    await connectorRepository.createHeartbeat({
      connectorNodeId: input.connectorNodeId,
      status: input.status,
      queueDepth: input.queueDepth,
      printerCount: input.printerCount,
      ...(input.metadata ? { metadata: input.metadata as Prisma.InputJsonValue } : {}),
    });

    await auditLogService.create({
      organizationId: input.organizationId,
      action: 'connector.heartbeat_recorded',
      resourceType: 'connector',
      resourceId: input.connectorNodeId,
      metadata: {
        status: input.status,
        queueDepth: input.queueDepth,
        printerCount: input.printerCount,
      },
    });

    return connectorRepository.update(input.connectorNodeId, {
      status: input.status,
      lastHeartbeatAt: new Date(),
    });
  },

  async getNextJob(args: {
    organizationId: string;
    printerId?: string | null | undefined;
  }) {
    return queueRepository.findNextDispatchCandidate(args.organizationId, args.printerId);
  },

  async lockJob(args: {
    organizationId: string;
    connectorNodeId: string;
    queueEntryId: string;
    actorUserId?: string | null;
    lockDurationMs?: number | undefined;
  }) {
    const queueEntry = await queueRepository.findById(args.queueEntryId);

    if (!queueEntry) {
      throw new NotFoundError('Queue entry not found');
    }

    const locked = await queueService.lockEntry({
      queueEntryId: args.queueEntryId,
      connectorNodeId: args.connectorNodeId,
      ...(args.lockDurationMs !== undefined ? { lockDurationMs: args.lockDurationMs } : {}),
    });

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'connector.job_locked',
      resourceType: 'queueEntry',
      resourceId: args.queueEntryId,
      metadata: {
        connectorNodeId: args.connectorNodeId,
      },
    });

    return locked;
  },

  async recordJobResult(args: {
    organizationId: string;
    connectorNodeId: string;
    actorUserId?: string | null;
    input: ConnectorJobResultInput;
  }) {
    const job = await jobRepository.findById(args.organizationId, args.input.jobId);

    if (!job) {
      throw new NotFoundError('Job not found');
    }

    const updateData =
      args.input.status === 'COMPLETED'
        ? { status: 'COMPLETED' as const, completedAt: new Date() }
        : args.input.status === 'FAILED'
          ? { status: 'FAILED' as const, failedAt: new Date() }
          : args.input.status === 'PRINTING'
            ? { status: 'PRINTING' as const, startedAt: new Date() }
            : args.input.status === 'PAUSED'
              ? { status: 'PAUSED' as const, pausedAt: new Date() }
              : { status: 'CANCELED' as const, canceledAt: new Date() };

    const updatedJob = await jobRepository.update(job.id, updateData);

    await jobRepository.createAttempt({
      jobId: job.id,
      printerId: job.printerId,
      connectorNodeId: args.connectorNodeId,
      attemptNumber: (await jobRepository.getAttemptCount(job.id)) + 1,
      status: updatedJob.status,
      completedAt: ['COMPLETED', 'FAILED', 'CANCELED'].includes(args.input.status)
        ? new Date()
        : null,
      failureReason: args.input.failureReason ?? null,
      ...(args.input.metadata
        ? { operationalMetadata: args.input.metadata as Prisma.InputJsonValue }
        : {}),
    });

    if (args.input.status === 'COMPLETED') {
      await queueService.markCompleted(args.input.queueEntryId);
    } else {
      await queueService.clearLock(args.input.queueEntryId);
    }

    await auditLogService.create({
      organizationId: args.organizationId,
      userId: args.actorUserId,
      action: 'connector.job_result_recorded',
      resourceType: 'job',
      resourceId: job.id,
      metadata: args.input,
    });

    return updatedJob;
  },

  async ingestPrinterStatus(args: {
    organizationId: string;
    connectorNodeId: string;
    printerId: string;
    snapshot: PrinterSnapshotInput;
  }) {
    const printer = await printerRepository.findById(args.organizationId, args.printerId);

    if (!printer) {
      throw new NotFoundError('Printer not found');
    }

    await printerRepository.createSnapshot({
      printerId: printer.id,
      status: args.snapshot.status,
      nozzleTemperatureC: args.snapshot.nozzleTemperatureC,
      bedTemperatureC: args.snapshot.bedTemperatureC,
      chamberTemperatureC: args.snapshot.chamberTemperatureC,
      progressPercent: args.snapshot.progressPercent,
      activeJobId: args.snapshot.activeJobId,
      connected: args.snapshot.connected,
      capturedAt: args.snapshot.capturedAt,
    });

    await printerRepository.update(printer.id, {
      status: args.snapshot.status,
      lastSeenAt: args.snapshot.capturedAt,
    });

    await printerRepository.createEvent({
      printerId: printer.id,
      eventType: 'CONNECTOR_STATUS_INGESTED',
      message: `Status ingested by connector ${args.connectorNodeId}`,
      occurredAt: args.snapshot.capturedAt,
    });

    return {
      printerId: printer.id,
      updatedAt: args.snapshot.capturedAt,
    };
  },
};
