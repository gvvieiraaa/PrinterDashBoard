import type { OrgPricingConfigDto } from './types';
import { apiClient } from './client';

export function fetchPricingConfig() {
  return apiClient.get<OrgPricingConfigDto>('/api/pricing-config');
}

export function updatePricingConfig(body: OrgPricingConfigDto) {
  return apiClient.patch<OrgPricingConfigDto>('/api/pricing-config', body);
}
