type EventPayload = Record<string, unknown>;

export const domainEventBus = {
  publish(name: string, payload: EventPayload) {
    return {
      name,
      payload,
      publishedAt: new Date(),
    };
  },
};
