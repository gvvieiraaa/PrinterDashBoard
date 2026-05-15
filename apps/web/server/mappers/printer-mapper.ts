type AmsUnit = {
  id: string;
  unitNumber: number;
  slots: Array<{
    id: string;
    slotNumber: number;
    filamentId: string | null;
    filament: {
      id: string;
      brand: string;
      name: string;
      material: string;
      colorHex: string | null;
    } | null;
  }>;
};

export function toPrinterDetailsDto(
  printer: Parameters<typeof toPrinterDto>[0] & { amsUnits?: AmsUnit[] },
) {
  return {
    ...toPrinterDto(printer),
    amsUnits: (printer.amsUnits ?? []).map((unit) => ({
      id: unit.id,
      unitNumber: unit.unitNumber,
      slots: unit.slots.map((slot) => ({
        id: slot.id,
        slotNumber: slot.slotNumber,
        filamentId: slot.filamentId,
        filament: slot.filament
          ? {
              id: slot.filament.id,
              brand: slot.filament.brand,
              name: slot.filament.name,
              material: slot.filament.material,
              colorHex: slot.filament.colorHex,
            }
          : null,
      })),
    })),
  };
}

export function toPrinterDto(printer: {
  id: string;
  name: string;
  model: string;
  vendor: string;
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
  purchasePriceBrl?: number | null;
  expectedLifespanHours?: number | null;
  depreciationRatePerHour?: number | null;
  ipAddress?: string | null;
  accessCode?: string | null;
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
    vendor: printer.vendor,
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
    purchasePriceBrl: printer.purchasePriceBrl ?? null,
    expectedLifespanHours: printer.expectedLifespanHours ?? null,
    depreciationRatePerHour: printer.depreciationRatePerHour ?? null,
    ipAddress: printer.ipAddress ?? null,
    accessCode: printer.accessCode ?? null,
    supportedMaterials: printer.supportedMaterials,
    alerts: printer.alerts ?? [],
    snapshots: printer.snapshots ?? [],
  };
}
