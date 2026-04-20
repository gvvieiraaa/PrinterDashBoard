export const queueNames = {
  connectorDispatch: 'connector-dispatch',
  connectorHeartbeat: 'connector-heartbeat',
} as const;

export type QueueName = (typeof queueNames)[keyof typeof queueNames];
