export const jobStatusValues = [
  'DRAFT',
  'QUEUED',
  'READY',
  'DISPATCHING',
  'PRINTING',
  'PAUSED',
  'COMPLETED',
  'FAILED',
  'CANCELED',
] as const;

export const JobStatus = Object.freeze(
  jobStatusValues.reduce(
    (accumulator, value) => ({
      ...accumulator,
      [value]: value,
    }),
    {} as Record<(typeof jobStatusValues)[number], (typeof jobStatusValues)[number]>,
  ),
);

export type JobStatus = (typeof jobStatusValues)[number];
