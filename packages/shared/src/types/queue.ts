import type { z } from 'zod';

import type { QueueEntryInput, queueEntrySchema } from '../schemas/queue';

export type QueueEntry = QueueEntryInput;
export type QueueEntryRecord = z.infer<typeof queueEntrySchema>;
