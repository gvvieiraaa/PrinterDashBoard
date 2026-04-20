import type { Logger } from 'pino';

import type { PlatformApiClient } from '../client/platform-api-client';
import { retryWithBackoff } from '../types';

export class JobLocker {
  private readonly activeQueueEntries = new Set<string>();

  constructor(
    private readonly client: PlatformApiClient,
    private readonly connectorNodeId: string,
    private readonly logger: Logger,
  ) {}

  get activeLockCount(): number {
    return this.activeQueueEntries.size;
  }

  async acquire(queueEntryId: string, lockDurationMs = 60_000): Promise<boolean> {
    if (this.activeQueueEntries.has(queueEntryId)) {
      this.logger.debug({ queueEntryId }, 'Skipping queue entry already locked locally');
      return false;
    }

    this.activeQueueEntries.add(queueEntryId);

    try {
      await retryWithBackoff(
        () => this.client.lockJob(this.connectorNodeId, queueEntryId, lockDurationMs),
        {
          label: 'job-lock',
          retries: 2,
          baseDelayMs: 250,
          maxDelayMs: 1000,
        },
        (error, attempt, nextDelayMs) => {
          this.logger.warn(
            {
              queueEntryId,
              error,
              attempt,
              nextDelayMs,
            },
            'Retrying queue lock',
          );
        },
      );

      return true;
    } catch (error) {
      this.activeQueueEntries.delete(queueEntryId);
      throw error;
    }
  }

  release(queueEntryId: string): void {
    this.activeQueueEntries.delete(queueEntryId);
  }
}
