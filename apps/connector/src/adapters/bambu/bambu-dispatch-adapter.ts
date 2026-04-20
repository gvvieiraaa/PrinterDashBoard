import type { Logger } from 'pino';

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

export class BambuDispatchAdapterPlaceholder implements BambuDispatchAdapter {
  constructor(private readonly logger: Logger) {}

  async validatePrinterAvailability(
    input: ValidatePrinterAvailabilityInput,
  ): Promise<ValidatePrinterAvailabilityResult> {
    this.logger.warn(
      {
        printerId: input.printer.id,
        jobId: input.job.id,
      },
      'Real Bambu adapter is not implemented in this repository baseline',
    );

    return {
      available: false,
      checkedAt: new Date(),
      reasons: ['Real Bambu integration adapter is not implemented yet. Use BAMBU_ADAPTER=mock.'],
      metadata: {
        adapter: 'dispatch-placeholder',
      },
    };
  }

  async importPrintFile(_input: ImportPrintFileInput): Promise<ImportPrintFileResult> {
    throw new Error(
      'Real Bambu file import is not implemented. This repository intentionally avoids private or invented APIs.',
    );
  }

  async dispatchJob(_input: DispatchJobInput): Promise<DispatchJobResult> {
    throw new Error(
      'Real Bambu job dispatch is not implemented. This repository intentionally avoids private or invented APIs.',
    );
  }

  async fetchPrinterState(input: FetchPrinterStateInput): Promise<BambuPrinterState> {
    return {
      printerId: input.printer.id,
      connected: false,
      status: input.printer.status,
      progressPercent: null,
      nozzleTemperatureC: null,
      bedTemperatureC: null,
      chamberTemperatureC: null,
      activeJobId: null,
      observedAt: new Date(),
      terminalJob: null,
      metadata: {
        adapter: 'dispatch-placeholder',
        reason: 'No real Bambu state integration configured',
      },
    };
  }
}
