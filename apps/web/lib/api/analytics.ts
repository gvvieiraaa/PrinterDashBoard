import type { AnalyticsSummaryDto, JobAnalyticsDto, PrinterAnalyticsDto } from './types';

import { apiClient } from './client';

export function fetchAnalyticsSummary() {
  return apiClient.get<AnalyticsSummaryDto>('/api/analytics/summary');
}

export function fetchPrinterAnalytics() {
  return apiClient.get<PrinterAnalyticsDto[]>('/api/analytics/printers');
}

export function fetchJobAnalytics() {
  return apiClient.get<JobAnalyticsDto>('/api/analytics/jobs');
}

export function fetchDashboardOverview() {
  return apiClient.get<import('./types').DashboardOverviewDto>('/api/dashboard/overview');
}
