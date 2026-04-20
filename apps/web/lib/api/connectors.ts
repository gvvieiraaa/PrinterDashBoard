import type { AdminOverviewDto, ConnectorDto } from './types';

import { apiClient } from './client';

export function fetchConnectors() {
  return apiClient.get<ConnectorDto[]>('/api/connectors');
}

export function fetchAdminOverview() {
  return apiClient.get<AdminOverviewDto>('/api/admin/overview');
}
