export const connectorStatusValues = ['ONLINE', 'DEGRADED', 'OFFLINE', 'STOPPED'] as const;

export const ConnectorStatus = Object.freeze(
  connectorStatusValues.reduce(
    (accumulator, value) => ({
      ...accumulator,
      [value]: value,
    }),
    {} as Record<(typeof connectorStatusValues)[number], (typeof connectorStatusValues)[number]>,
  ),
);

export type ConnectorStatus = (typeof connectorStatusValues)[number];
