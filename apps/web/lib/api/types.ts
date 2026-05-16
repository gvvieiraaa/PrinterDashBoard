import type {
  AlertSeverity,
  ConnectorStatus,
  JobStatus,
  PrinterStatus,
  QueuePriority,
  UserRole,
} from '@print-farm/shared';

export interface ApiErrorPayload {
  code: string;
  message: string;
  details: unknown;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface LocationSummary {
  id: string;
  name: string;
}

export interface PrinterSnapshotDto {
  id: string;
  status: PrinterStatus;
  nozzleTemperatureC: number | null;
  bedTemperatureC: number | null;
  chamberTemperatureC: number | null;
  progressPercent: number | null;
  activeJobId: string | null;
  connected: boolean;
  capturedAt: string;
}

export interface PrinterAlertDto {
  id: string;
  title: string;
  severity: AlertSeverity;
  resolvedAt: string | null;
}

export interface PrinterFilamentDto {
  id: string;
  brand: string;
  name: string;
  material: string;
  colorHex: string | null;
}

export interface PrinterAmsSlotDto {
  id: string;
  slotNumber: number;
  filamentId: string | null;
  filament: PrinterFilamentDto | null;
}

export interface PrinterAmsUnitDto {
  id: string;
  unitNumber: number;
  slots: PrinterAmsSlotDto[];
}

export interface PrinterSummaryDto {
  id: string;
  name: string;
  model: string;
  vendor: string;
  status: PrinterStatus;
  locationId: string | null;
  location: LocationSummary | null;
  serialNumber: string | null;
  buildVolumeXMm: number | null;
  buildVolumeYMm: number | null;
  buildVolumeZMm: number | null;
  nozzleDiameterMm: number | null;
  hasAms: boolean;
  maintenanceBlocked: boolean;
  maintenanceReason: string | null;
  purchasePriceBrl: number | null;
  expectedLifespanHours: number | null;
  depreciationRatePerHour: number | null;
  ipAddress: string | null;
  accessCode: string | null;
  supportedMaterials: string[];
  alerts: PrinterAlertDto[];
  snapshots: PrinterSnapshotDto[];
}

export interface PrinterDetailsDto extends PrinterSummaryDto {
  amsUnits: PrinterAmsUnitDto[];
}

export interface PrinterEventDto {
  id: string;
  eventType: string;
  severity: AlertSeverity | null;
  message: string;
  payload?: Record<string, unknown> | null;
  occurredAt: string;
}

export interface ProjectSummaryDto {
  id: string;
  name: string;
  slug: string;
}

export interface FileAssetSummaryDto {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
  checksum?: string;
}

export interface PrintProfileSummaryDto {
  id: string;
  name: string;
  layerHeightMm: number;
}

export interface ConnectorNodeSummaryDto {
  id: string;
  name: string;
  status: ConnectorStatus;
}

export interface JobAttemptDto {
  id: string;
  attemptNumber: number;
  status: JobStatus;
  failureReason?: string | null;
  startedAt?: string;
  completedAt?: string | null;
  connectorNode?: ConnectorNodeSummaryDto | null;
  operationalMetadata?: Record<string, unknown> | null;
}

export interface QueueEntrySummaryDto {
  id: string;
  position: number;
  priority: QueuePriority;
  source: 'MANUAL' | 'AUTO_ASSIGN';
  printerId: string | null;
  queueLabel: string;
  notes: string | null;
  lockedAt: string | null;
  lockExpiresAt: string | null;
  dispatchedAt: string | null;
  printer: {
    id: string;
    name: string;
    status: PrinterStatus;
  } | null;
  lockedByConnector: ConnectorNodeSummaryDto | null;
  job: {
    id: string;
    title: string;
    status: JobStatus;
    priority: QueuePriority;
    requiredMaterial?: string | null;
    project?: ProjectSummaryDto | null;
    printer?: {
      id: string;
      name: string;
    } | null;
  } | null;
}

export interface JobSummaryDto {
  id: string;
  title: string;
  status: JobStatus;
  priority: QueuePriority;
  quantity: number | null;
  printerId: string | null;
  printer: {
    id: string;
    name: string;
    status: PrinterStatus;
  } | null;
  project: ProjectSummaryDto | null;
  fileAsset: FileAssetSummaryDto | null;
  printProfile: PrintProfileSummaryDto | null;
  requiredMaterial: string | null;
  requiresAms: boolean;
  queueEntries: Array<{
    id: string;
    queueLabel: string;
    position: number;
    printerId: string | null;
    enqueuedAt?: string;
  }>;
  attempts: JobAttemptDto[];
  readyAt: string | null;
}

export interface JobDetailsDto {
  id: string;
  title: string;
  status: JobStatus;
  priority: QueuePriority;
  quantity: number;
  printerId: string | null;
  printer: {
    id: string;
    name: string;
    status: PrinterStatus;
  } | null;
  project: ProjectSummaryDto;
  fileAsset: FileAssetSummaryDto;
  printProfile: PrintProfileSummaryDto;
  createdBy: {
    id: string;
    name: string | null;
    email: string;
  };
  requiredMaterial: string | null;
  requiresAms: boolean;
  requiredNozzleMm: number | null;
  minBuildVolumeXMm: number | null;
  minBuildVolumeYMm: number | null;
  minBuildVolumeZMm: number | null;
  requestedStartAt: string | null;
  readyAt: string | null;
  startedAt: string | null;
  pausedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
  canceledAt: string | null;
  queueEntries: Array<{
    id: string;
    queueLabel: string;
    position: number;
    printerId: string | null;
    priority: QueuePriority;
    notes: string | null;
    enqueuedAt: string;
    dispatchedAt: string | null;
    completedAt: string | null;
    cancelledAt: string | null;
  }>;
  attempts: JobAttemptDto[];
}

export interface AnalyticsSummaryDto {
  printers: number;
  jobs: number;
  alerts: number;
  queueEntries: number;
  printingPrinters: number;
  queuedUrgent: number;
  successRate: number;
  printedHours: number;
}

export interface PrinterAnalyticsDto {
  printerId: string;
  name: string;
  status: PrinterStatus;
  utilizationJobs: number;
  completedJobs: number;
  failedJobs: number;
  hoursPrinted: number;
  uptimePercent: number;
  idlePercent: number;
  latestProgressPercent: number | null;
}

export interface JobAnalyticsTimelinePoint {
  id: string;
  status: JobStatus;
  printerId: string | null;
  priority: QueuePriority;
  createdAt: string;
  completedAt: string | null;
  failedAt: string | null;
}

export interface JobAnalyticsDto {
  total: number;
  successRate: number;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  byFailureReason: Record<string, number>;
  timeline: JobAnalyticsTimelinePoint[];
}

export interface AlertDto {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  createdAt: string;
  resolvedAt: string | null;
  printer: {
    id: string;
    name: string;
  } | null;
  job: {
    id: string;
    title: string;
  } | null;
  connectorNode: ConnectorNodeSummaryDto | null;
}

export interface ConnectorHeartbeatDto {
  id: string;
  status: ConnectorStatus;
  queueDepth: number;
  printerCount: number;
  observedAt: string;
  metadata?: Record<string, unknown> | null;
}

export interface ConnectorDto {
  id: string;
  name: string;
  host: string | null;
  status: ConnectorStatus;
  version: string;
  lastHeartbeatAt: string | null;
  updatedAt: string;
  heartbeats: ConnectorHeartbeatDto[];
}

export interface UserDto {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AuditLogDto {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string;
  createdAt: string;
  metadata?: Record<string, unknown> | null;
  user: {
    id: string;
    name: string | null;
    email: string;
  } | null;
}

export interface AdminOverviewDto {
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  users: UserDto[];
  connectors: ConnectorDto[];
  alerts: AlertDto[];
  auditLogs: AuditLogDto[];
  dispatchRules: string[];
}

export interface DashboardOverviewDto {
  kpis: {
    printerCount: number;
    printingCount: number;
    completedJobs: number;
    alertCount: number;
    queueCount: number;
  };
  printers: Array<
    PrinterSummaryDto & {
      jobs: Array<{
        id: string;
        title: string;
        status: JobStatus;
        fileAsset: FileAssetSummaryDto | null;
      }>;
    }
  >;
  recentEvents: Array<
    PrinterEventDto & {
      printer: {
        id: string;
        name: string;
      };
    }
  >;
  recentQueueEntries: Array<
    QueueEntrySummaryDto & {
      job: QueueEntrySummaryDto['job'] & {
        project: ProjectSummaryDto;
      };
    }
  >;
  recentJobs: JobDetailsDto[];
}

export interface PricingBreakdownDto {
  filamentCost: number;
  electricityCost: number;
  printerCost: number;
  laborCost: number;
  suppliesCost: number;
  packagingCost: number;
  subtotal: number;
  final: number;
  suggested: number;
  marketplace: number;
}

export interface ProductDto {
  id: string;
  name: string;
  description: string | null;
  fileAssetId: string;
  fileAsset: { id: string; name: string; mimeType: string; sizeBytes: number };
  printProfileId: string | null;
  printProfile: { id: string; name: string; layerHeightMm: number; requiredMaterial: string | null } | null;
  weightGrams: number;
  estimatedPrintHours: number;
  estimatedLaborHours: number;
  suppliesCost: number;
  packagingCost: number;
  filamentId: string;
  filament: {
    id: string;
    name: string;
    brand: string;
    material: string;
    colorHex: string;
    pricePerGram: number;
  };
  active: boolean;
  sku: string | null;
  pricing: PricingBreakdownDto;
}

export interface OrgPricingConfigDto {
  filamentRatePerGram: number;
  electricityRatePerHour: number;
  printerDepreciationPerHour: number;
  laborRatePerHour: number;
  finalMultiplier: number;
  suggestedMultiplier: number;
  marketplaceMultiplier: number;
}

export interface PrintProfileDetailDto {
  id: string;
  name: string;
  layerHeightMm: number;
  requiredMaterial: string | null;
  requiresAms: boolean;
  requiredNozzleMm: number | null;
}

export interface FilamentDto {
  id: string;
  name: string;
  brand: string;
  material: string;
  colorHex: string;
  spoolWeightGrams: number;
  remainingWeightGrams: number;
  pricePerGram: number;
  createdAt: string;
  updatedAt: string;
}

export interface MarketplaceOrderDto {
  id: string;
  platform: string;
  externalOrderId: string;
  sku: string;
  quantity: number;
  jobIds: string[];
  forwardedAt: string;
}

export interface AgentRunSummary {
  run_id: string;
  agent: string;
  status: 'running' | 'ok' | 'failed' | 'idle';
  started_at: string;
  finished_at: string | null;
  duration_s: number | null;
  result: Record<string, unknown>;
  error: string | null;
}

export interface AgentStatus {
  agent: string;
  status: 'running' | 'ok' | 'failed' | 'idle';
  description: string;
  type: 'scheduled' | 'interactive';
  last_run: AgentRunSummary | null;
}

export interface AgentRun extends AgentRunSummary {
  logs: string;
}
