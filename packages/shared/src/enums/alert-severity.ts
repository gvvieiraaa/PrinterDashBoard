export const alertSeverityValues = ['INFO', 'WARNING', 'ERROR', 'CRITICAL'] as const;

export const AlertSeverity = Object.freeze(
  alertSeverityValues.reduce(
    (accumulator, value) => ({
      ...accumulator,
      [value]: value,
    }),
    {} as Record<(typeof alertSeverityValues)[number], (typeof alertSeverityValues)[number]>,
  ),
);

export type AlertSeverity = (typeof alertSeverityValues)[number];
