import { z } from 'zod';

import { printerStatusValues } from '../enums/printer-status';

export const printerStatusSchema = z.enum(printerStatusValues);

export const printerSnapshotSchema = z.object({
  status: printerStatusSchema,
  nozzleTemperatureC: z.number().min(0).max(400).nullable(),
  bedTemperatureC: z.number().min(0).max(200).nullable(),
  chamberTemperatureC: z.number().min(-20).max(120).nullable(),
  progressPercent: z.number().min(0).max(100).nullable(),
  activeJobId: z.string().cuid().nullable(),
  connected: z.boolean(),
  capturedAt: z.coerce.date(),
});

export const printerEventSchema = z.object({
  printerId: z.string().cuid(),
  eventType: z.string().min(2).max(120),
  severity: z.enum(['INFO', 'WARNING', 'ERROR', 'CRITICAL']).optional(),
  message: z.string().min(2).max(500),
  payload: z.record(z.string(), z.unknown()).optional(),
  occurredAt: z.coerce.date().optional(),
});

export const printerSchema = z.object({
  id: z.string().cuid().optional(),
  organizationId: z.string().cuid().optional(),
  locationId: z.string().cuid().nullable(),
  name: z.string().min(2).max(120),
  vendor: z.string().min(1).max(120),
  model: z.string().min(2).max(120),
  serialNumber: z.string().min(3).max(120).nullable(),
  status: printerStatusSchema,
  buildVolumeXMm: z.number().int().positive(),
  buildVolumeYMm: z.number().int().positive(),
  buildVolumeZMm: z.number().int().positive(),
  nozzleDiameterMm: z.number().positive(),
  supportedMaterials: z.array(z.string().min(2).max(50)).min(1),
  hasAms: z.boolean(),
  maintenanceBlocked: z.boolean(),
  maintenanceReason: z.string().max(500).nullable(),
  purchasePriceBrl: z.number().positive().nullable().optional(),
  expectedLifespanHours: z.number().positive().nullable().optional(),
  depreciationRatePerHour: z.number().positive().nullable().optional(),
  ipAddress: z
    .string()
    .max(255)
    .regex(
      /^[a-zA-Z0-9][a-zA-Z0-9.\-_]*(:\d{1,5})?$/,
      'Must be a hostname or IP address (no protocol or path)',
    )
    .nullable()
    .optional(),
  accessCode: z.string().max(64).nullable().optional(),
});

export const createPrinterSchema = printerSchema.omit({
  id: true,
});

export const updatePrinterSchema = createPrinterSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one printer field must be updated');

export type PrinterInput = z.infer<typeof printerSchema>;
export type PrinterSnapshotInput = z.infer<typeof printerSnapshotSchema>;
export type PrinterEventInput = z.infer<typeof printerEventSchema>;
export type CreatePrinterInput = z.infer<typeof createPrinterSchema>;
export type UpdatePrinterInput = z.infer<typeof updatePrinterSchema>;
