import { z } from 'zod';

import { connectorStatusValues } from '../enums/connector-status';

export const connectorStatusSchema = z.enum(connectorStatusValues);

export const connectorHeartbeatSchema = z.object({
  connectorNodeId: z.string().cuid(),
  status: connectorStatusSchema,
  queueDepth: z.number().int().nonnegative(),
  printerCount: z.number().int().nonnegative(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  observedAt: z.coerce.date().optional(),
});

export const connectorNodeSchema = z.object({
  id: z.string().cuid().optional(),
  organizationId: z.string().cuid(),
  name: z.string().min(2).max(120),
  status: connectorStatusSchema,
  version: z.string().min(1).max(50),
  host: z.string().min(2).max(255).nullable(),
});

export const connectorRegisterSchema = z.object({
  organizationId: z.string().cuid(),
  name: z.string().min(2).max(120),
  version: z.string().min(1).max(50),
  host: z.string().min(2).max(255).nullable().optional(),
});

export const connectorHeartbeatInputSchema = z.object({
  connectorNodeId: z.string().cuid(),
  status: connectorStatusSchema,
  queueDepth: z.number().int().nonnegative(),
  printerCount: z.number().int().nonnegative(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const connectorJobResultSchema = z.object({
  jobId: z.string().cuid(),
  queueEntryId: z.string().cuid(),
  attemptId: z.string().cuid().optional(),
  status: z.enum(['PRINTING', 'COMPLETED', 'FAILED', 'PAUSED', 'CANCELED']),
  message: z.string().min(2).max(500),
  failureReason: z.string().max(500).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const fileCompleteSchema = z.object({
  fileAssetId: z.string().cuid(),
  checksum: z.string().min(3).max(255),
  sizeBytes: z.number().int().positive(),
});

export type ConnectorNodeInput = z.infer<typeof connectorNodeSchema>;
export type ConnectorHeartbeatInput = z.infer<typeof connectorHeartbeatSchema>;
export type ConnectorRegisterInput = z.infer<typeof connectorRegisterSchema>;
export type ConnectorHeartbeatDto = z.infer<typeof connectorHeartbeatInputSchema>;
export type ConnectorJobResultInput = z.infer<typeof connectorJobResultSchema>;
export type FileCompleteInput = z.infer<typeof fileCompleteSchema>;
