import type { Logger } from 'pino';

import type { PlatformApiClient } from '../client/platform-api-client';
import { sleep, type PlatformQueueCandidate } from '../types';

import type { ConnectorBambuAdapter } from '../adapters/bambu';

import type { BambuAdapterJob, BambuAdapterPrinter } from '@print-farm/shared';

import { JobDownloader } from './job-downloader';
import { JobLocker } from './job-locker';

export class JobRunner {
  constructor(
    private readonly client: PlatformApiClient,
    private readonly adapter: ConnectorBambuAdapter,
    private readonly downloader: JobDownloader,
    private readonly locker: JobLocker,
    private readonly connectorNodeId: string,
    private readonly logger: Logger,
    private readonly onCompleted: () => void,
    private readonly onFailed: () => void,
  ) {}

  async run(candidate: PlatformQueueCandidate): Promise<void> {
    const acquired = await this.locker.acquire(candidate.id);
    if (!acquired) {
      return;
    }

    try {
      const printer = this.requirePrinter(candidate);
      const job = this.toAdapterJob(candidate);

      await this.client.markJobDispatching(job.id);

      const file = await this.downloader.download(candidate.job.fileAsset.id);

      const availability = await this.adapter.validatePrinterAvailability({
        printer,
        job,
        file,
      });

      if (!availability.available) {
        await this.client.reportJobResult(this.connectorNodeId, {
          jobId: job.id,
          queueEntryId: job.queueEntryId,
          status: 'FAILED',
          message: 'Printer availability validation failed',
          failureReason: availability.reasons.join('; ') || 'Printer unavailable',
          ...(availability.metadata ? { metadata: availability.metadata } : {}),
        });

        this.onFailed();
        return;
      }

      const imported = await this.adapter.importPrintFile({
        printer,
        job,
        file,
      });

      const dispatched = await this.adapter.dispatchJob({
        printer,
        job,
        file,
        importReference: imported.importReference,
      });

      await this.client.reportJobResult(this.connectorNodeId, {
        jobId: job.id,
        queueEntryId: job.queueEntryId,
        status: 'PRINTING',
        message: dispatched.message ?? 'Job accepted by adapter',
        metadata: {
          importReference: imported.importReference,
          dispatchReference: dispatched.dispatchReference,
          adapter: 'bambu',
          ...(imported.metadata ?? {}),
          ...(dispatched.metadata ?? {}),
        },
      });

      await this.monitorUntilTerminal(printer, job);
    } catch (error) {
      this.logger.error(
        {
          error,
          queueEntryId: candidate.id,
          jobId: candidate.job.id,
        },
        'Job execution failed',
      );

      await this.safeFail(candidate, error);
      this.onFailed();
    } finally {
      this.locker.release(candidate.id);
    }
  }

  private async monitorUntilTerminal(printer: BambuAdapterPrinter, job: BambuAdapterJob): Promise<void> {
    const deadline = Date.now() + 20 * 60_000;

    while (Date.now() < deadline) {
      const state = await this.adapter.fetchPrinterState({
        printer,
      });

      if (state.terminalJob?.jobId === job.id) {
        await this.client.reportJobResult(this.connectorNodeId, {
          jobId: job.id,
          queueEntryId: job.queueEntryId,
          status: state.terminalJob.status,
          message: state.terminalJob.message,
          failureReason: state.terminalJob.failureReason ?? null,
          metadata: {
            ...(state.metadata ?? {}),
            observedAt: state.observedAt.toISOString(),
          },
        });

        if (state.terminalJob.status === 'COMPLETED') {
          this.onCompleted();
        } else {
          this.onFailed();
        }

        return;
      }

      this.logger.debug(
        {
          printerId: printer.id,
          jobId: job.id,
          progressPercent: state.progressPercent,
          status: state.status,
        },
        'Waiting for adapter terminal state',
      );

      await sleep(2_000);
    }

    throw new Error(`Timed out waiting for terminal state for job ${job.id}`);
  }

  private requirePrinter(candidate: PlatformQueueCandidate): BambuAdapterPrinter {
    if (!candidate.printer) {
      throw new Error(`Queue entry ${candidate.id} does not have an assigned printer`);
    }

    return {
      id: candidate.printer.id,
      name: candidate.printer.name,
      model: candidate.printer.model,
      vendor: candidate.printer.vendor,
      status: candidate.printer.status,
      serialNumber: candidate.printer.serialNumber,
      nozzleDiameterMm: candidate.printer.nozzleDiameterMm,
      ipAddress: candidate.printer.ipAddress,
      accessCode: candidate.printer.accessCode,
      hasAms: candidate.printer.hasAms,
      maintenanceBlocked: candidate.printer.maintenanceBlocked,
      maintenanceReason: candidate.printer.maintenanceReason,
      supportedMaterials: candidate.printer.supportedMaterials,
    };
  }

  private toAdapterJob(candidate: PlatformQueueCandidate): BambuAdapterJob {
    const status =
      candidate.job.status === 'READY' || candidate.job.status === 'DISPATCHING'
        ? candidate.job.status
        : 'READY';

    return {
      id: candidate.job.id,
      queueEntryId: candidate.id,
      title: candidate.job.title,
      status,
      priority: candidate.job.priority,
      requiredMaterial: candidate.job.requiredMaterial ?? null,
      requiresAms: candidate.job.requiresAms,
      requiredNozzleMm: candidate.job.requiredNozzleMm ?? null,
      quantity: candidate.job.quantity,
    };
  }

  private async safeFail(candidate: PlatformQueueCandidate, error: unknown): Promise<void> {
    try {
      await this.client.reportJobResult(this.connectorNodeId, {
        jobId: candidate.job.id,
        queueEntryId: candidate.id,
        status: 'FAILED',
        message: 'Connector failed to process job',
        failureReason: error instanceof Error ? error.message : 'Unknown connector error',
      });
    } catch (reportError) {
      this.logger.error(
        {
          error: reportError,
          queueEntryId: candidate.id,
          jobId: candidate.job.id,
        },
        'Unable to report failed job result back to platform',
      );
    }
  }
}
