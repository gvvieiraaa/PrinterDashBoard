export function toJobDto(job: {
  id: string;
  title: string;
  status: string;
  priority: string;
  quantity?: number;
  printerId: string | null;
  printer?: {
    id: string;
    name: string;
    status: string;
  } | null;
  project?: {
    id: string;
    name: string;
  } | null;
  fileAsset?: {
    id: string;
    name: string;
    mimeType: string;
  } | null;
  printProfile?: {
    id: string;
    name: string;
    layerHeightMm: number;
  } | null;
  requiredMaterial?: string | null;
  requiresAms?: boolean;
  queueEntries?: Array<{
    id: string;
    queueLabel: string;
    position: number;
    printerId: string | null;
    enqueuedAt?: Date;
  }>;
  attempts?: Array<{
    id: string;
    attemptNumber: number;
    status: string;
    failureReason?: string | null;
    startedAt?: Date;
    completedAt?: Date | null;
    connectorNode?: {
      id: string;
      name: string;
    } | null;
  }>;
  readyAt: Date | null;
}) {
  return {
    id: job.id,
    title: job.title,
    status: job.status,
    priority: job.priority,
    quantity: job.quantity ?? null,
    printerId: job.printerId,
    printer: job.printer ?? null,
    project: job.project ?? null,
    fileAsset: job.fileAsset ?? null,
    printProfile: job.printProfile ?? null,
    requiredMaterial: job.requiredMaterial ?? null,
    requiresAms: job.requiresAms ?? false,
    queueEntries: job.queueEntries ?? [],
    attempts: job.attempts ?? [],
    readyAt: job.readyAt,
  };
}
