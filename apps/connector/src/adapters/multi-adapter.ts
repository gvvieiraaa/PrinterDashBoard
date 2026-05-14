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

export class MultiPrinterAdapter implements BambuDispatchAdapter {
  constructor(
    private readonly bambuAdapter: BambuDispatchAdapter,
    private readonly snapmakerAdapter: BambuDispatchAdapter,
    private readonly logger: Logger,
  ) {}

  validatePrinterAvailability(
    input: ValidatePrinterAvailabilityInput,
  ): Promise<ValidatePrinterAvailabilityResult> {
    return this.pick(input.printer.vendor).validatePrinterAvailability(input);
  }

  importPrintFile(input: ImportPrintFileInput): Promise<ImportPrintFileResult> {
    return this.pick(input.printer.vendor).importPrintFile(input);
  }

  dispatchJob(input: DispatchJobInput): Promise<DispatchJobResult> {
    return this.pick(input.printer.vendor).dispatchJob(input);
  }

  fetchPrinterState(input: FetchPrinterStateInput): Promise<BambuPrinterState> {
    return this.pick(input.printer.vendor).fetchPrinterState(input);
  }

  private pick(vendor: string): BambuDispatchAdapter {
    if (vendor === 'Snapmaker') return this.snapmakerAdapter;
    this.logger.debug({ vendor }, 'Routing to Bambu adapter');
    return this.bambuAdapter;
  }
}
