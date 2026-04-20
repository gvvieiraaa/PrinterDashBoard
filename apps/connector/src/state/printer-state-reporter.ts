import type { Logger } from 'pino';

import type { PlatformApiClient } from '../client/platform-api-client';
import type { PlatformPrinter } from '../types';
import { retryWithBackoff } from '../types';

import type { ConnectorBambuAdapter } from '../adapters/bambu';

export class PrinterStateReporter {
  private timer: NodeJS.Timeout | null = null;
  private inFlight = false;
  private knownPrinters = new Map<string, PlatformPrinter>();

  constructor(
    private readonly client: PlatformApiClient,
    private readonly adapter: ConnectorBambuAdapter,
    private readonly connectorNodeId: string,
    private readonly intervalMs: number,
    private readonly logger: Logger,
  ) {}

  get printerCount(): number {
    return this.knownPrinters.size;
  }

  start() {
    void this.reportOnce();
    this.timer = setInterval(() => {
      void this.reportOnce();
    }, this.intervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async reportOnce(): Promise<void> {
    if (this.inFlight) {
      return;
    }

    this.inFlight = true;

    try {
      const printers = await retryWithBackoff(
        () => this.client.listPrinters(),
        {
          label: 'list-printers',
          retries: 2,
          baseDelayMs: 500,
          maxDelayMs: 2000,
        },
        (error, attempt, nextDelayMs) => {
          this.logger.warn({ error, attempt, nextDelayMs }, 'Retrying printer list fetch');
        },
      );

      this.knownPrinters = new Map(printers.map((printer) => [printer.id, printer]));

      for (const printer of printers) {
        const state = await this.adapter.fetchPrinterState({
          printer,
        });

        await this.client.reportPrinterState(this.connectorNodeId, {
          printerId: printer.id,
          snapshot: {
            status: state.status,
            nozzleTemperatureC: state.nozzleTemperatureC,
            bedTemperatureC: state.bedTemperatureC,
            chamberTemperatureC: state.chamberTemperatureC,
            progressPercent: state.progressPercent,
            activeJobId: state.activeJobId,
            connected: state.connected,
            capturedAt: state.observedAt,
          },
        });
      }

      this.logger.debug(
        {
          printerCount: printers.length,
        },
        'Reported printer states to platform',
      );
    } catch (error) {
      this.logger.error({ error }, 'Failed to report printer states');
    } finally {
      this.inFlight = false;
    }
  }
}
