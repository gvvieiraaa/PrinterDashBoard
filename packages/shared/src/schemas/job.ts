import { z } from 'zod';

import { jobStatusValues } from '../enums/job-status';
import { queuePriorityValues } from '../enums/queue-priority';

export const jobStatusSchema = z.enum(jobStatusValues);
export const queuePrioritySchema = z.enum(queuePriorityValues);

export const jobAttemptSchema = z.object({
  id: z.string().cuid().optional(),
  jobId: z.string().cuid(),
  printerId: z.string().cuid().nullable(),
  connectorNodeId: z.string().cuid().nullable(),
  attemptNumber: z.number().int().positive(),
  status: jobStatusSchema,
  startedAt: z.coerce.date().optional(),
  completedAt: z.coerce.date().nullable().optional(),
  failureReason: z.string().max(500).nullable().optional(),
  operationalMetadata: z.record(z.string(), z.unknown()).optional(),
});

export const jobSchema = z.object({
  id: z.string().cuid().optional(),
  organizationId: z.string().cuid(),
  projectId: z.string().cuid().nullable().optional(),
  fileAssetId: z.string().cuid().nullable().optional(),
  printProfileId: z.string().cuid().nullable().optional(),
  createdById: z.string().cuid(),
  title: z.string().min(2).max(160),
  quantity: z.number().int().positive(),
  status: jobStatusSchema,
  priority: queuePrioritySchema,
  printerId: z.string().cuid().nullable(),
  requiredMaterial: z.string().min(2).max(50).nullable().optional(),
  requiresAms: z.boolean().default(false),
  requiredNozzleMm: z.number().positive().nullable().optional(),
  minBuildVolumeXMm: z.number().int().positive().nullable().optional(),
  minBuildVolumeYMm: z.number().int().positive().nullable().optional(),
  minBuildVolumeZMm: z.number().int().positive().nullable().optional(),
  requestedStartAt: z.coerce.date().nullable().optional(),
});

export const createJobSchema = jobSchema.omit({
  id: true,
}).extend({
  status: jobStatusSchema.optional().default('DRAFT'),
  organizationId: z.string().cuid().optional(),
  createdById: z.string().cuid().optional(),
  quantity: z.number().int().positive().default(1),
  priority: queuePrioritySchema.default('NORMAL'),
});

export const updateJobSchema = createJobSchema
  .omit({
    organizationId: true,
    createdById: true,
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one job field must be updated');

export const assignJobSchema = z.object({
  printerId: z.string().cuid().nullable(),
});

export const requeueJobSchema = z.object({
  printerId: z.string().cuid().nullable().optional(),
  priority: queuePrioritySchema.optional(),
  queueLabel: z.string().min(2).max(120).optional(),
  notes: z.string().max(500).nullable().optional(),
});

export const cancelJobSchema = z.object({
  reason: z.string().min(2).max(500),
});

export type JobInput = z.infer<typeof jobSchema>;
export type JobAttemptInput = z.infer<typeof jobAttemptSchema>;
export type CreateJobInput = z.infer<typeof createJobSchema>;
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
export type AssignJobInput = z.infer<typeof assignJobSchema>;
export type RequeueJobInput = z.infer<typeof requeueJobSchema>;
export type CancelJobInput = z.infer<typeof cancelJobSchema>;
