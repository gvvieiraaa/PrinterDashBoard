import os from 'node:os';
import { z } from 'zod';
import type { Logger } from 'pino';

import type { ConnectorEnv } from '../config/env';
import {
  apiErrorEnvelopeSchema,
  apiSuccessEnvelopeSchema,
  platformConnectorSchema,
  platformFileSchema,
  platformPrinterSchema,
  platformQueueCandidateSchema,
  type ConnectorRuntimeMetrics,
  type PlatformConnector,
  type PlatformFile,
  type PlatformPrinter,
  type PlatformQueueCandidate,
} from '../types';

const paginatedPrintersSchema = z.object({
  items: z.array(platformPrinterSchema),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  total: z.number().int().nonnegative(),
});

export interface JobResultPayload {
  jobId: string;
  queueEntryId: string;
  status: 'PRINTING' | 'COMPLETED' | 'FAILED' | 'PAUSED' | 'CANCELED';
  message: string;
  failureReason?: string | null;
  metadata?: Record<string, unknown>;
}

export interface PrinterStatePayload {
  printerId: string;
  snapshot: {
    status: 'OFFLINE' | 'IDLE' | 'PREPARING' | 'PRINTING' | 'PAUSED' | 'ERROR' | 'MAINTENANCE';
    nozzleTemperatureC: number | null;
    bedTemperatureC: number | null;
    chamberTemperatureC: number | null;
    progressPercent: number | null;
    activeJobId: string | null;
    connected: boolean;
    capturedAt: Date;
  };
}

export class PlatformApiClient {
  private organizationId: string | null = null;

  constructor(
    private readonly env: ConnectorEnv,
    private readonly logger: Logger,
    private readonly version: string,
  ) {}

  getOrganizationId(): string | null {
    return this.organizationId;
  }

  async identifyConnector(): Promise<PlatformConnector> {
    const connectors = await this.requestJson(
      '/api/connectors',
      {
        method: 'GET',
      },
      z.array(platformConnectorSchema),
    );

    const existing = connectors.find(
      (connector) => connector.id === this.env.CONNECTOR_ID || connector.name === this.env.CONNECTOR_ID,
    );

    if (existing) {
      if (existing.organizationId) {
        this.organizationId = existing.organizationId;
      }

      this.logger.info(
        {
          connectorNodeId: existing.id,
          connectorExternalId: this.env.CONNECTOR_ID,
        },
        'Using existing platform connector registration',
      );

      return existing;
    }

    const connector = await this.requestJson(
      '/api/connectors/register',
      {
        method: 'POST',
        body: JSON.stringify({
          name: this.env.CONNECTOR_ID,
          version: this.version,
          host: os.hostname(),
        }),
      },
      platformConnectorSchema,
    );

    if (connector.organizationId) {
      this.organizationId = connector.organizationId;
    }

    this.logger.info(
      {
        connectorNodeId: connector.id,
        connectorExternalId: this.env.CONNECTOR_ID,
      },
      'Registered connector in platform API',
    );

    return connector;
  }

  async sendHeartbeat(connectorNodeId: string, metrics: ConnectorRuntimeMetrics): Promise<void> {
    await this.requestJson(
      '/api/connectors/heartbeat',
      {
        method: 'POST',
        body: JSON.stringify({
          ...(this.organizationId ? { organizationId: this.organizationId } : {}),
          connectorNodeId,
          status: 'ONLINE',
          queueDepth: metrics.activeQueueLocks,
          printerCount: metrics.knownPrinterCount,
          metadata: {
            connectorExternalId: this.env.CONNECTOR_ID,
            completedJobs: metrics.completedJobs,
            failedJobs: metrics.failedJobs,
            lastPollAt: metrics.lastPollAt?.toISOString() ?? null,
            adapter: this.env.BAMBU_ADAPTER,
          },
        }),
      },
      platformConnectorSchema,
    );
  }

  async getNextReadyJob(): Promise<PlatformQueueCandidate | null> {
    const url = new URL('/api/connectors/jobs/next', this.env.PLATFORM_API_URL);
    if (this.organizationId) {
      url.searchParams.set('organizationId', this.organizationId);
    }

    const response = await fetch(url, {
      method: 'GET',
      headers: this.buildHeaders(),
      cache: 'no-store',
    });

    const payload = (await response.json()) as unknown;
    const successSchema = apiSuccessEnvelopeSchema(platformQueueCandidateSchema.nullable());
    const success = successSchema.safeParse(payload);

    if (response.ok && success.success) {
      return success.data.data;
    }

    const error = apiErrorEnvelopeSchema.safeParse(payload);
    if (error.success) {
      throw new Error(error.data.error.message);
    }

    throw new Error('Unexpected response when polling next connector job');
  }

  async lockJob(connectorNodeId: string, queueEntryId: string, lockDurationMs: number): Promise<void> {
    await this.requestJson(
      `/api/connectors/${connectorNodeId}/job-lock`,
      {
        method: 'POST',
        body: JSON.stringify({
          ...(this.organizationId ? { organizationId: this.organizationId } : {}),
          queueEntryId,
          lockDurationMs,
        }),
      },
      z.unknown(),
    );
  }

  async markJobDispatching(jobId: string): Promise<void> {
    await this.requestJson(
      `/api/jobs/${jobId}/dispatch`,
      {
        method: 'POST',
      },
      z.unknown(),
    );
  }

  async reportJobResult(connectorNodeId: string, payload: JobResultPayload): Promise<void> {
    await this.requestJson(
      `/api/connectors/${connectorNodeId}/job-result`,
      {
        method: 'POST',
        body: JSON.stringify({
          ...(this.organizationId ? { organizationId: this.organizationId } : {}),
          payload,
        }),
      },
      z.unknown(),
    );
  }

  async listPrinters(): Promise<PlatformPrinter[]> {
    const data = await this.requestJson(
      '/api/printers?page=1&pageSize=100',
      {
        method: 'GET',
      },
      paginatedPrintersSchema,
    );

    return data.items;
  }

  async reportPrinterState(connectorNodeId: string, payload: PrinterStatePayload): Promise<void> {
    await this.requestJson(
      `/api/connectors/${connectorNodeId}/printer-status`,
      {
        method: 'POST',
        body: JSON.stringify({
          ...(this.organizationId ? { organizationId: this.organizationId } : {}),
          printerId: payload.printerId,
          snapshot: payload.snapshot,
        }),
      },
      z.unknown(),
    );
  }

  async getFileAsset(fileAssetId: string): Promise<PlatformFile> {
    return this.requestJson(
      `/api/files/${fileAssetId}`,
      {
        method: 'GET',
      },
      platformFileSchema,
    );
  }

  async downloadFile(downloadUrl: string, destinationPath: string): Promise<void> {
    const resolvedUrl = new URL(downloadUrl, this.env.PLATFORM_API_URL);
    const response = await fetch(resolvedUrl, {
      method: 'GET',
      headers: {
        authorization: `Bearer ${this.env.CONNECTOR_TOKEN}`,
        'x-connector-token': this.env.CONNECTOR_TOKEN,
        ...(this.organizationId ? { 'x-organization-id': this.organizationId } : {}),
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      const payload = await response.text();
      throw new Error(`Download failed with status ${response.status}: ${payload}`);
    }

    const bytes = new Uint8Array(await response.arrayBuffer());
    await import('node:fs/promises').then(({ writeFile }) => writeFile(destinationPath, bytes));
  }

  private async requestJson<TSchema extends z.ZodTypeAny>(
    input: string,
    init: RequestInit,
    schema: TSchema,
  ): Promise<z.infer<TSchema>> {
    const response = await fetch(new URL(input, this.env.PLATFORM_API_URL), {
      ...init,
      headers: {
        ...this.buildHeaders(),
        ...(init.headers ?? {}),
      },
      cache: 'no-store',
    });

    const payload = (await response.json()) as unknown;
    const successSchema = apiSuccessEnvelopeSchema(schema);
    const success = successSchema.safeParse(payload);

    if (response.ok && success.success) {
      return success.data.data;
    }

    const error = apiErrorEnvelopeSchema.safeParse(payload);
    if (error.success) {
      throw new Error(error.data.error.message);
    }

    throw new Error(`Unexpected platform response for ${input}`);
  }

  private buildHeaders(): HeadersInit {
    return {
      authorization: `Bearer ${this.env.CONNECTOR_TOKEN}`,
      'content-type': 'application/json',
      'x-connector-token': this.env.CONNECTOR_TOKEN,
      ...(this.organizationId ? { 'x-organization-id': this.organizationId } : {}),
    };
  }
}
