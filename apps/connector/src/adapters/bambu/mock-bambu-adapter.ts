import { randomUUID } from 'node:crypto';
import type { Logger } from 'pino';

import type { MockJobSimulation } from './types';

import type {
  BambuDispatchAdapter,
  BambuPrinterState,
  DispatchJobInput,
  DispatchJobResult,
  FetchPrinterStateInput,
  ImportPrintFileInput,
  ImportPrintFileResult,
  ValidatePrinterAvailabilityInput,
  ValidatePrinterAvailabilityResult,
} from '@print-farm/shared';

function shouldPredictableFailure(input: {
  jobTitle: string;
  fileName: string;
  printerName: string;
}): boolean {
  const haystack = `${input.jobTitle} ${input.fileName} ${input.printerName}`.toLowerCase();
  return haystack.includes('[fail]') || haystack.includes('fail');
}

function resolveDurationMs(jobTitle: string): number {
  const normalized = jobTitle.toLowerCase();
  if (normalized.includes('[slow]')) {
    return 30_000;
  }

  if (normalized.includes('[fast]')) {
    return 5_000;
  }

  return 15_000;
}

export class MockBambuAdapter implements BambuDispatchAdapter {
  private readonly simulations = new Map<string, MockJobSimulation>();

  constructor(private readonly logger: Logger) {}

  async validatePrinterAvailability(
    input: ValidatePrinterAvailabilityInput,
  ): Promise<ValidatePrinterAvailabilityResult> {
    const reasons: string[] = [];

    if (!['IDLE', 'PREPARING', 'PAUSED'].includes(input.printer.status)) {
      reasons.push('Printer status is not dispatch-compatible in mock adapter');
    }

    if (input.printer.maintenanceBlocked) {
      reasons.push(input.printer.maintenanceReason ?? 'Printer is maintenance-blocked');
    }

    if (
      input.job.requiredMaterial &&
      !input.printer.supportedMaterials.includes(input.job.requiredMaterial)
    ) {
      reasons.push('Printer does not support the required material');
    }

    if (input.job.requiresAms && !input.printer.hasAms) {
      reasons.push('Job requires AMS support');
    }

    if (
      input.job.requiredNozzleMm !== null &&
      input.job.requiredNozzleMm !== undefined &&
      input.printer.nozzleDiameterMm !== input.job.requiredNozzleMm
    ) {
      reasons.push('Printer nozzle diameter is incompatible');
    }

    return {
      available: reasons.length === 0,
      checkedAt: new Date(),
      reasons,
      metadata: {
        adapter: 'mock',
      },
    };
  }

  async importPrintFile(input: ImportPrintFileInput): Promise<ImportPrintFileResult> {
    const importReference = `mock-import-${randomUUID()}`;

    this.logger.info(
      {
        printerId: input.printer.id,
        fileAssetId: input.file.fileAssetId,
        importReference,
      },
      'Mock adapter imported print file',
    );

    return {
      imported: true,
      importReference,
      importedAt: new Date(),
      message: 'Mock import completed successfully',
      metadata: {
        adapter: 'mock',
      },
    };
  }

  async dispatchJob(input: DispatchJobInput): Promise<DispatchJobResult> {
    const startedAt = new Date();
    const simulation: MockJobSimulation = {
      job: input.job,
      printer: input.printer,
      file: input.file,
      startedAt,
      durationMs: resolveDurationMs(input.job.title),
      shouldFail: shouldPredictableFailure({
        jobTitle: input.job.title,
        fileName: input.file.name,
        printerName: input.printer.name,
      }),
      importReference: input.importReference,
      dispatchReference: `mock-dispatch-${randomUUID()}`,
    };

    this.simulations.set(input.printer.id, simulation);

    this.logger.info(
      {
        printerId: input.printer.id,
        jobId: input.job.id,
        queueEntryId: input.job.queueEntryId,
        dispatchReference: simulation.dispatchReference,
        shouldFail: simulation.shouldFail,
        durationMs: simulation.durationMs,
      },
      'Mock adapter accepted dispatch',
    );

    return {
      accepted: true,
      dispatchReference: simulation.dispatchReference,
      startedAt,
      message: 'Mock dispatch accepted',
      metadata: {
        adapter: 'mock',
        shouldFail: simulation.shouldFail,
      },
    };
  }

  async fetchPrinterState(input: FetchPrinterStateInput): Promise<BambuPrinterState> {
    const simulation = this.simulations.get(input.printer.id);

    if (!simulation) {
      return {
        printerId: input.printer.id,
        connected: input.printer.status !== 'OFFLINE',
        status: input.printer.status,
        progressPercent: null,
        nozzleTemperatureC: input.printer.status === 'PRINTING' ? 220 : 28,
        bedTemperatureC: input.printer.status === 'PRINTING' ? 60 : 24,
        chamberTemperatureC: input.printer.status === 'PRINTING' ? 35 : 22,
        activeJobId: null,
        observedAt: new Date(),
        terminalJob: null,
        metadata: {
          adapter: 'mock',
          mode: 'idle',
        },
      };
    }

    const elapsedMs = Date.now() - simulation.startedAt.getTime();
    const progressPercent = Math.min(100, (elapsedMs / simulation.durationMs) * 100);

    if (elapsedMs >= simulation.durationMs) {
      this.simulations.delete(input.printer.id);

      return {
        printerId: input.printer.id,
        connected: true,
        status: simulation.shouldFail ? 'ERROR' : 'IDLE',
        progressPercent: simulation.shouldFail ? 67 : 100,
        nozzleTemperatureC: simulation.shouldFail ? 160 : 29,
        bedTemperatureC: simulation.shouldFail ? 45 : 25,
        chamberTemperatureC: simulation.shouldFail ? 31 : 23,
        activeJobId: null,
        observedAt: new Date(),
        terminalJob: {
          jobId: simulation.job.id,
          status: simulation.shouldFail ? 'FAILED' : 'COMPLETED',
          message: simulation.shouldFail
            ? 'Mock adapter completed with predictable failure'
            : 'Mock adapter completed successfully',
          failureReason: simulation.shouldFail ? 'Predictable mock failure triggered' : null,
        },
        metadata: {
          adapter: 'mock',
          dispatchReference: simulation.dispatchReference,
        },
      };
    }

    return {
      printerId: input.printer.id,
      connected: true,
      status: 'PRINTING',
      progressPercent,
      nozzleTemperatureC: 220,
      bedTemperatureC: 60,
      chamberTemperatureC: 37,
      activeJobId: simulation.job.id,
      observedAt: new Date(),
      terminalJob: null,
      metadata: {
        adapter: 'mock',
        dispatchReference: simulation.dispatchReference,
      },
    };
  }
}
