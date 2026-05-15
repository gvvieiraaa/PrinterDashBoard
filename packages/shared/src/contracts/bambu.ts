import { z } from 'zod';

import { connectorHeartbeatSchema } from '../schemas/connector';
import { jobSchema } from '../schemas/job';
import { printerSchema, printerSnapshotSchema, printerStatusSchema } from '../schemas/printer';

export const bambuConnectorCapabilitySchema = z.object({
  ingestPrinterState: z.boolean(),
  ingestEvents: z.boolean(),
  dispatchJobs: z.boolean(),
  syncAmsInventory: z.boolean(),
});

export const bambuConnectorRegistrationSchema = z.object({
  nodeName: z.string().min(2).max(120),
  organizationId: z.string().cuid(),
  version: z.string().min(1).max(50),
  capabilities: bambuConnectorCapabilitySchema,
});

export const printerStateIngestionSchema = z.object({
  printer: printerSchema,
  snapshot: printerSnapshotSchema,
});

export const jobDispatchRequestSchema = z.object({
  job: jobSchema,
  connectorNodeId: z.string().cuid(),
  requestedAt: z.coerce.date(),
});

export const connectorHeartbeatPayloadSchema = connectorHeartbeatSchema.extend({
  nodeName: z.string().min(2).max(120),
});

export const bambuAdapterPrinterSchema = z.object({
  id: z.string().cuid(),
  name: z.string().min(2).max(120),
  model: z.string().min(2).max(120),
  vendor: z.string().min(1).max(120),
  status: printerStatusSchema,
  serialNumber: z.string().min(1).max(120).nullable(),
  nozzleDiameterMm: z.number().positive().nullable(),
  ipAddress: z.string().max(255).nullable().optional(),
  accessCode: z.string().max(64).nullable().optional(),
  hasAms: z.boolean(),
  maintenanceBlocked: z.boolean(),
  maintenanceReason: z.string().max(500).nullable(),
  supportedMaterials: z.array(z.string().min(1).max(50)),
});

export const bambuAdapterFileSchema = z.object({
  fileAssetId: z.string().cuid(),
  name: z.string().min(2).max(160),
  mimeType: z.string().min(3).max(120),
  checksum: z.string().min(1).max(255),
  sizeBytes: z.number().int().positive(),
  localPath: z.string().min(1),
  downloadUrl: z.string().url().nullable().optional(),
  storageKey: z.string().min(1),
});

export const bambuAdapterJobSchema = z.object({
  id: z.string().cuid(),
  queueEntryId: z.string().cuid(),
  title: z.string().min(2).max(160),
  status: z.enum(['READY', 'DISPATCHING', 'PRINTING', 'PAUSED', 'COMPLETED', 'FAILED', 'CANCELED']),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']),
  requiredMaterial: z.string().min(1).max(50).nullable(),
  requiresAms: z.boolean(),
  requiredNozzleMm: z.number().positive().nullable(),
  quantity: z.number().int().positive(),
});

export const validatePrinterAvailabilityInputSchema = z.object({
  printer: bambuAdapterPrinterSchema,
  job: bambuAdapterJobSchema,
  file: bambuAdapterFileSchema,
});

export const validatePrinterAvailabilityResultSchema = z.object({
  available: z.boolean(),
  checkedAt: z.coerce.date(),
  reasons: z.array(z.string().min(1)).default([]),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const importPrintFileInputSchema = z.object({
  printer: bambuAdapterPrinterSchema,
  file: bambuAdapterFileSchema,
  job: bambuAdapterJobSchema,
});

export const importPrintFileResultSchema = z.object({
  imported: z.boolean(),
  importReference: z.string().min(1),
  importedAt: z.coerce.date(),
  message: z.string().min(1).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const dispatchJobInputSchema = z.object({
  printer: bambuAdapterPrinterSchema,
  file: bambuAdapterFileSchema,
  job: bambuAdapterJobSchema,
  importReference: z.string().min(1),
});

export const dispatchJobResultSchema = z.object({
  accepted: z.boolean(),
  dispatchReference: z.string().min(1),
  startedAt: z.coerce.date(),
  message: z.string().min(1).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const fetchPrinterStateInputSchema = z.object({
  printer: bambuAdapterPrinterSchema,
});

export const bambuPrinterStateSchema = z.object({
  printerId: z.string().cuid(),
  connected: z.boolean(),
  status: printerStatusSchema,
  progressPercent: z.number().min(0).max(100).nullable(),
  nozzleTemperatureC: z.number().min(0).max(400).nullable(),
  bedTemperatureC: z.number().min(0).max(200).nullable(),
  chamberTemperatureC: z.number().min(-20).max(120).nullable(),
  activeJobId: z.string().cuid().nullable(),
  observedAt: z.coerce.date(),
  terminalJob: z
    .object({
      jobId: z.string().cuid(),
      status: z.enum(['COMPLETED', 'FAILED', 'CANCELED']),
      message: z.string().min(1),
      failureReason: z.string().max(500).nullable().optional(),
    })
    .nullable()
    .optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type BambuConnectorCapability = z.infer<typeof bambuConnectorCapabilitySchema>;
export type BambuConnectorRegistration = z.infer<typeof bambuConnectorRegistrationSchema>;
export type PrinterStateIngestion = z.infer<typeof printerStateIngestionSchema>;
export type JobDispatchRequest = z.infer<typeof jobDispatchRequestSchema>;
export type ConnectorHeartbeatPayload = z.infer<typeof connectorHeartbeatPayloadSchema>;
export type BambuAdapterPrinter = z.infer<typeof bambuAdapterPrinterSchema>;
export type BambuAdapterFile = z.infer<typeof bambuAdapterFileSchema>;
export type BambuAdapterJob = z.infer<typeof bambuAdapterJobSchema>;
export type ValidatePrinterAvailabilityInput = z.infer<typeof validatePrinterAvailabilityInputSchema>;
export type ValidatePrinterAvailabilityResult = z.infer<typeof validatePrinterAvailabilityResultSchema>;
export type ImportPrintFileInput = z.infer<typeof importPrintFileInputSchema>;
export type ImportPrintFileResult = z.infer<typeof importPrintFileResultSchema>;
export type DispatchJobInput = z.infer<typeof dispatchJobInputSchema>;
export type DispatchJobResult = z.infer<typeof dispatchJobResultSchema>;
export type FetchPrinterStateInput = z.infer<typeof fetchPrinterStateInputSchema>;
export type BambuPrinterState = z.infer<typeof bambuPrinterStateSchema>;

export interface BambuDispatchAdapter {
  validatePrinterAvailability(
    input: ValidatePrinterAvailabilityInput,
  ): Promise<ValidatePrinterAvailabilityResult>;
  importPrintFile(input: ImportPrintFileInput): Promise<ImportPrintFileResult>;
  dispatchJob(input: DispatchJobInput): Promise<DispatchJobResult>;
  fetchPrinterState(input: FetchPrinterStateInput): Promise<BambuPrinterState>;
}
