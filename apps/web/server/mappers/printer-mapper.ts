export function toPrinterDto(printer: {
  id: string;
  name: string;
  model: string;
  status: string;
  locationId?: string | null;
  location?: {
    id: string;
    name: string;
  } | null;
  serialNumber?: string | null;
  buildVolumeXMm?: number;
  buildVolumeYMm?: number;
  buildVolumeZMm?: number;
  nozzleDiameterMm?: number;
  hasAms?: boolean;
  maintenanceBlocked: boolean;
  maintenanceReason?: string | null;
  supportedMaterials: string[];
  alerts?: Array<{
    id: string;
    title: string;
    severity: string;
    resolvedAt: Date | null;
  }>;
  snapshots?: Array<{
    id: string;
    status: string;
    progressPercent: number | null;
    nozzleTemperatureC: number | null;
    bedTemperatureC: number | null;
    chamberTemperatureC: number | null;
    connected: boolean;
    activeJobId: string | null;
    capturedAt: Date;
  }>;
}) {
  return {
    id: printer.id,
    name: printer.name,
    model: printer.model,
    status: printer.status,
    locationId: printer.locationId ?? null,
    location: printer.location ?? null,
    serialNumber: printer.serialNumber ?? null,
    buildVolumeXMm: printer.buildVolumeXMm ?? null,
    buildVolumeYMm: printer.buildVolumeYMm ?? null,
    buildVolumeZMm: printer.buildVolumeZMm ?? null,
    nozzleDiameterMm: printer.nozzleDiameterMm ?? null,
    hasAms: printer.hasAms ?? false,
    maintenanceBlocked: printer.maintenanceBlocked,
    maintenanceReason: printer.maintenanceReason ?? null,
    supportedMaterials: printer.supportedMaterials,
    alerts: printer.alerts ?? [],
    snapshots: printer.snapshots ?? [],
  };
}
