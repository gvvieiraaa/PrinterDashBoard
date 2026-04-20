import type { Logger } from 'pino';

import type { PlatformApiClient } from '../client/platform-api-client';
import type { ConnectorRuntimeMetrics } from '../types';
import { retryWithBackoff } from '../types';

export class HeartbeatService {
  private timer: NodeJS.Timeout | null = null;
  private inFlight = false;

  constructor(
    private readonly client: PlatformApiClient,
    private readonly connectorNodeId: string,
    private readonly intervalMs: number,
    private readonly metricsProvider: () => ConnectorRuntimeMetrics,
    private readonly logger: Logger,
  ) {}

  start() {
    void this.beatOnce();
    this.timer = setInterval(() => {
      void this.beatOnce();
    }, this.intervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async beatOnce(): Promise<void> {
    if (this.inFlight) {
      return;
    }

    this.inFlight = true;
    try {
      const metrics = this.metricsProvider();
      await retryWithBackoff(
        () => this.client.sendHeartbeat(this.connectorNodeId, metrics),
        {
          label: 'heartbeat',
          retries: 2,
          baseDelayMs: 500,
          maxDelayMs: 2000,
        },
        (error, attempt, nextDelayMs) => {
          this.logger.warn(
            {
              error,
              attempt,
              nextDelayMs,
            },
            'Retrying heartbeat',
          );
        },
      );

      this.logger.debug(metrics, 'Heartbeat sent successfully');
    } catch (error) {
      this.logger.error({ error }, 'Heartbeat failed');
    } finally {
      this.inFlight = false;
    }
  }
}
