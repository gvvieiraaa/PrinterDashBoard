export const queuePriorityValues = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;

export const QueuePriority = Object.freeze(
  queuePriorityValues.reduce(
    (accumulator, value) => ({
      ...accumulator,
      [value]: value,
    }),
    {} as Record<(typeof queuePriorityValues)[number], (typeof queuePriorityValues)[number]>,
  ),
);

export type QueuePriority = (typeof queuePriorityValues)[number];
