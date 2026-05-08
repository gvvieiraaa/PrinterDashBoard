export function toQueueEntryDto(entry: {
  id: string;
  position: number;
  priority: string;
  source: string;
  printerId: string | null;
  queueLabel: string;
  notes?: string | null;
  lockedAt?: Date | null;
  lockExpiresAt?: Date | null;
  dispatchedAt?: Date | null;
  printer?: {
    id: string;
    name: string;
    status: string;
  } | null;
  lockedByConnector?: {
    id: string;
    name: string;
    status: string;
  } | null;
  job?: {
    id: string;
    title: string;
    status: string;
    priority: string;
    requiredMaterial?: string | null;
    project?: {
      id: string;
      name: string;
    } | null;
    printer?: {
      id: string;
      name: string;
    } | null;
  };
}) {
  return {
    id: entry.id,
    position: entry.position,
    priority: entry.priority,
    source: entry.source,
    printerId: entry.printerId,
    queueLabel: entry.queueLabel,
    notes: entry.notes ?? null,
    lockedAt: entry.lockedAt ?? null,
    lockExpiresAt: entry.lockExpiresAt ?? null,
    dispatchedAt: entry.dispatchedAt ?? null,
    printer: entry.printer ?? null,
    lockedByConnector: entry.lockedByConnector ?? null,
    job: entry.job ?? null,
  };
}
