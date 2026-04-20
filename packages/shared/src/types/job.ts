import type { z } from 'zod';

import type { JobAttemptInput, JobInput, jobAttemptSchema, jobSchema } from '../schemas/job';

export type Job = JobInput;
export type JobAttempt = JobAttemptInput;

export type JobRecord = z.infer<typeof jobSchema>;
export type JobAttemptRecord = z.infer<typeof jobAttemptSchema>;
