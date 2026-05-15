import { z } from 'zod';

export const connectorVersion = '0.1.0';

export const platformConnectorSchema = z.object({
  id: z.string().cuid(),
  organizationId: z.string().cuid().optional(),
  name: z.string().min(2),
  status: z.string().min(2),
  version: z.string().min(1),
  host: z.string().nullable().optional(),
  lastHeartbeatAt: z.coerce.date().nullable().optional(),
  updatedAt: z.coerce.date().optional(),
});

export const platformPrinterSchema = z.object({
  id: z.string().cuid(),
  name: z.string().min(2),
  model: z.string().min(2),
  vendor: z.string().min(1),
  status: z.enum(['OFFLINE', 'IDLE', 'PREPARING', 'PRINTING', 'PAUSED', 'ERROR', 'MAINTENANCE']),
  serialNumber: z.string().nullable(),
  nozzleDiameterMm: z.number().nullable(),
  ipAddress: z.string().nullable().optional(),
  accessCode: z.string().nullable().optional(),
  hasAms: z.boolean(),
  maintenanceBlocked: z.boolean(),
  maintenanceReason: z.string().nullable(),
  supportedMaterials: z.array(z.string()),
});

export const platformFileSchema = z.object({
  id: z.string().cuid(),
  organizationId: z.string().cuid(),
  projectId: z.string().cuid(),
  uploadedById: z.string().cuid().nullable().optional(),
  name: z.string().min(2),
  storageKey: z.string().min(1),
  checksum: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  sourceType: z.string().min(1),
  downloadUrl: z.string().optional(),
  downloadMode: z.string().optional(),
});

export const platformQueueCandidateSchema = z.object({
  id: z.string().cuid(),
  position: z.number().int().nonnegative(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']),
  printerId: z.string().cuid().nullable(),
  queueLabel: z.string().min(1),
  notes: z.string().nullable(),
  lockedAt: z.coerce.date().nullable().optional(),
  lockExpiresAt: z.coerce.date().nullable().optional(),
  dispatchedAt: z.coerce.date().nullable().optional(),
  printer: platformPrinterSchema.nullable(),
  job: z.object({
    id: z.string().cuid(),
    fileAssetId: z.string().cuid(),
    title: z.string().min(2),
    quantity: z.number().int().positive().default(1),
    priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']),
    status: z.enum([
      'DRAFT',
      'QUEUED',
      'READY',
      'DISPATCHING',
      'PRINTING',
      'PAUSED',
      'COMPLETED',
      'FAILED',
      'CANCELED',
    ]),
    printerId: z.string().cuid().nullable(),
    requiredMaterial: z.string().nullable().optional(),
    requiresAms: z.boolean().default(false),
    requiredNozzleMm: z.number().nullable().optional(),
    fileAsset: z.object({
      id: z.string().cuid(),
      name: z.string().min(2),
      mimeType: z.string().min(1),
      checksum: z.string().optional(),
      sizeBytes: z.number().int().positive().optional(),
    }),
    printProfile: z
      .object({
        id: z.string().cuid(),
        name: z.string().min(1),
      })
      .nullable()
      .optional(),
    printer: platformPrinterSchema.nullable().optional(),
  }),
});

export const apiSuccessEnvelopeSchema = <T extends z.ZodTypeAny>(schema: T) =>
  z.object({
    success: z.literal(true),
    data: schema,
  });

export const apiErrorEnvelopeSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().nullable(),
  }),
});

export type PlatformConnector = z.infer<typeof platformConnectorSchema>;
export type PlatformPrinter = z.infer<typeof platformPrinterSchema>;
export type PlatformFile = z.infer<typeof platformFileSchema>;
export type PlatformQueueCandidate = z.infer<typeof platformQueueCandidateSchema>;

export interface RetryOptions {
  retries: number;
  baseDelayMs: number;
  maxDelayMs?: number;
  factor?: number;
  label: string;
}

export interface ConnectorRuntimeMetrics {
  activeQueueLocks: number;
  knownPrinterCount: number;
  completedJobs: number;
  failedJobs: number;
  lastPollAt: Date | null;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  options: RetryOptions,
  onRetry?: (error: unknown, attempt: number, nextDelayMs: number) => void,
): Promise<T> {
  const factor = options.factor ?? 2;
  let attempt = 0;

  while (true) {
    try {
      return await operation();
    } catch (error) {
      attempt += 1;

      if (attempt > options.retries) {
        throw error;
      }

      const nextDelayMs = Math.min(
        options.maxDelayMs ?? options.baseDelayMs * factor ** attempt,
        options.baseDelayMs * factor ** (attempt - 1),
      );

      onRetry?.(error, attempt, nextDelayMs);
      await sleep(nextDelayMs);
    }
  }
}
