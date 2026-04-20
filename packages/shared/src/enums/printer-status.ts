export const printerStatusValues = [
  'OFFLINE',
  'IDLE',
  'PREPARING',
  'PRINTING',
  'PAUSED',
  'ERROR',
  'MAINTENANCE',
] as const;

export const PrinterStatus = Object.freeze(
  printerStatusValues.reduce(
    (accumulator, value) => ({
      ...accumulator,
      [value]: value,
    }),
    {} as Record<(typeof printerStatusValues)[number], (typeof printerStatusValues)[number]>,
  ),
);

export type PrinterStatus = (typeof printerStatusValues)[number];
