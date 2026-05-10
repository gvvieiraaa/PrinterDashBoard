import { z } from 'zod';

import { queuePriorityValues } from '../enums/queue-priority';

export const queuePriorityValueSchema = z.enum(queuePriorityValues);

export const queueEntrySchema = z.object({
  id: z.string().cuid().optional(),
  organizationId: z.string().cuid(),
  jobId: z.string().cuid(),
  printerId: z.string().cuid().nullable(),
  priority: queuePriorityValueSchema,
  position: z.number().int().nonnegative(),
  availableAt: z.coerce.date().optional(),
  scheduledFor: z.coerce.date().nullable().optional(),
  queueLabel: z.string().min(2).max(120),
  notes: z.string().max(500).nullable().optional(),
});

export const reorderQueueSchema = z.object({
  printerId: z.string().cuid().nullable().optional(),
  entries: z
    .array(
      z.object({
        queueEntryId: z.string().cuid(),
        position: z.number().int().nonnegative(),
      }),
    )
    .min(1),
});

export type QueueEntryInput = z.infer<typeof queueEntrySchema>;
export type ReorderQueueInput = z.infer<typeof reorderQueueSchema>;

export const patchQueueEntrySchema = z.object({
  priority: queuePriorityValueSchema.optional(),
  printerId: z.string().cuid().nullable().optional(),
});

export type PatchQueueEntryInput = z.infer<typeof patchQueueEntrySchema>;
