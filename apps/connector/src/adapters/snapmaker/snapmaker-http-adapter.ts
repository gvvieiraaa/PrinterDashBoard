import { readFile } from 'node:fs/promises';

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

interface SnapmakerStatus {
  status?: string;
  headStatus?: string;
}

export class SnapmakerHttpAdapter implements BambuDispatchAdapter {
  constructor(private readonly logger: Logger) {}

  async validatePrinterAvailability(
    input: ValidatePrinterAvailabilityInput,
  ): Promise<ValidatePrinterAvailabilityResult> {
    const reasons: string[] = [];

    if (!['IDLE', 'PREPARING', 'PAUSED'].includes(input.printer.status)) {
      reasons.push('Printer is not in a dispatchable state');
    }

    if (input.printer.maintenanceBlocked) {
      reasons.push(input.printer.maintenanceReason ?? 'Printer is maintenance-blocked');
    }

    return {
      available: reasons.length === 0,
      checkedAt: new Date(),
      reasons,
      metadata: { adapter: 'snapmaker-http' },
    };
  }

  async importPrintFile(_input: ImportPrintFileInput): Promise<ImportPrintFileResult> {
    // Snapmaker uploads the file during dispatch (multipart POST) — import is a no-op here
    return {
      imported: true,
      importReference: 'snapmaker-inline',
      importedAt: new Date(),
      message: 'File will be uploaded during dispatch step',
      metadata: { adapter: 'snapmaker-http' },
    };
  }

  async dispatchJob(input: DispatchJobInput): Promise<DispatchJobResult> {
    const ip = input.printer.ipAddress;

    if (!ip) {
      throw new Error(`Snapmaker printer ${input.printer.id} has no ipAddress configured`);
    }

    const fileBytes = await readFile(input.file.localPath);
    const form = new FormData();
    form.append('file', new Blob([fileBytes]), input.file.name);

    const res = await fetch(`http://${ip}/api/v1/print`, { method: 'POST', body: form });

    if (!res.ok) {
      throw new Error(`Snapmaker dispatch failed with status ${res.status}`);
    }

    const ref = `snapmaker-${input.printer.id}-${Date.now()}`;

    this.logger.info(
      { printerId: input.printer.id, jobId: input.job.id, ref },
      'Snapmaker adapter dispatched job',
    );

    return {
      accepted: true,
      dispatchReference: ref,
      startedAt: new Date(),
      message: 'Dispatched via Snapmaker local HTTP API',
      metadata: { adapter: 'snapmaker-http', ip },
    };
  }

  async fetchPrinterState(input: FetchPrinterStateInput): Promise<BambuPrinterState> {
    const ip = input.printer.ipAddress;

    if (!ip) {
      return this.offlineState(input.printer.id, 'no_ip_address');
    }

    try {
      const res = await fetch(`http://${ip}/api/v1/status`, {
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = (await res.json()) as SnapmakerStatus;
      const status = this.normalizeStatus(data.status ?? data.headStatus ?? 'idle');

      return {
        printerId: input.printer.id,
        connected: true,
        status,
        progressPercent: null,
        nozzleTemperatureC: null,
        bedTemperatureC: null,
        chamberTemperatureC: null,
        activeJobId: null,
        observedAt: new Date(),
        metadata: { adapter: 'snapmaker-http', ip },
      };
    } catch (err) {
      this.logger.warn({ printerId: input.printer.id, ip, err }, 'Snapmaker status fetch failed');
      return this.offlineState(input.printer.id, String(err));
    }
  }

  private offlineState(printerId: string, reason: string): BambuPrinterState {
    return {
      printerId,
      connected: false,
      status: 'OFFLINE',
      progressPercent: null,
      nozzleTemperatureC: null,
      bedTemperatureC: null,
      chamberTemperatureC: null,
      activeJobId: null,
      observedAt: new Date(),
      metadata: { adapter: 'snapmaker-http', reason },
    };
  }

  private normalizeStatus(raw: string): BambuPrinterState['status'] {
    const s = raw.toLowerCase();
    if (s.includes('print') || s.includes('running')) return 'PRINTING';
    if (s.includes('pause')) return 'PAUSED';
    if (s.includes('error')) return 'ERROR';
    if (s.includes('idle') || s === 'standby' || s === 'ready') return 'IDLE';
    return 'OFFLINE';
  }
}
