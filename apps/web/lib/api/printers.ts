import type { PrinterDetailsDto, PrinterEventDto, PrinterSummaryDto, PrinterSnapshotDto, PaginatedResponse } from './types';

import { apiClient } from './client';

export interface PrinterListParams {
  page?: number;
  pageSize?: number;
  status?: string;
  search?: string;
}

export function fetchPrinters(params?: PrinterListParams) {
  return apiClient.get<PaginatedResponse<PrinterSummaryDto>>('/api/printers', params);
}

export function fetchPrinter(printerId: string) {
  return apiClient.get<PrinterDetailsDto>(`/api/printers/${printerId}`);
}

export function fetchPrinterEvents(
  printerId: string,
  params?: { page?: number; pageSize?: number },
) {
  return apiClient.get<PrinterEventDto[]>(`/api/printers/${printerId}/events`, params);
}

export function fetchPrinterSnapshots(
  printerId: string,
  params?: { page?: number; pageSize?: number },
) {
  return apiClient.get<PrinterSnapshotDto[]>(`/api/printers/${printerId}/snapshots`, params);
}

export function createPrinter(body: {
  name: string;
  vendor: string;
  model: string;
  serialNumber?: string | null;
  locationId?: string | null;
  buildVolumeXMm: number;
  buildVolumeYMm: number;
  buildVolumeZMm: number;
  nozzleDiameterMm: number;
  hasAms: boolean;
  supportedMaterials: string[];
  maintenanceBlocked?: boolean;
  maintenanceReason?: string | null;
  ipAddress?: string | null;
  purchasePriceBrl?: number | null;
  expectedLifespanHours?: number | null;
  depreciationRatePerHour?: number | null;
}) {
  return apiClient.post<PrinterSummaryDto>('/api/printers', body);
}

export function updatePrinter(
  id: string,
  body: Partial<Parameters<typeof createPrinter>[0]>,
) {
  return apiClient.patch<PrinterSummaryDto>(`/api/printers/${id}`, body);
}

export function importFromBambuCloud(credentials: { email: string; password: string }) {
  return apiClient.post<{
    printers: Array<{ serial: string; model: string; name: string; vendor: string }>;
  }>('/api/printers/bambu-import/auth', credentials);
}
