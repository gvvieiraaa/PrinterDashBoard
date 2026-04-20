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
