import type { Logger } from 'pino';

import type { PlatformApiClient } from '../client/platform-api-client';
import { retryWithBackoff } from '../types';

import { JobRunner } from './job-runner';

export class JobPoller {
  private timer: NodeJS.Timeout | null = null;
  private inFlight = false;

  constructor(
    private readonly client: PlatformApiClient,
    private readonly runner: JobRunner,
    private readonly intervalMs: number,
    private readonly logger: Logger,
    private readonly onPollCompleted: () => void,
  ) {}

  start() {
    void this.pollOnce();
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, this.intervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async pollOnce(): Promise<void> {
    if (this.inFlight) {
      return;
    }

    this.inFlight = true;

    try {
      while (true) {
        const candidate = await retryWithBackoff(
          () => this.client.getNextReadyJob(),
          {
            label: 'job-poll',
            retries: 2,
            baseDelayMs: 500,
            maxDelayMs: 2000,
          },
          (error, attempt, nextDelayMs) => {
            this.logger.warn({ error, attempt, nextDelayMs }, 'Retrying queue polling');
          },
        );

        this.onPollCompleted();

        if (!candidate) {
          break;
        }

        this.logger.info(
          {
            queueEntryId: candidate.id,
            jobId: candidate.job.id,
            printerId: candidate.printerId,
            priority: candidate.priority,
          },
          'Connector polled a dispatch candidate',
        );

        await this.runner.run(candidate);
      }
    } catch (error) {
      this.logger.error({ error }, 'Job polling failed');
    } finally {
      this.inFlight = false;
    }
  }
}
