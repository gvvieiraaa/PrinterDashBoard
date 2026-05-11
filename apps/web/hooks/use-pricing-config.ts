'use client';
import { fetchPricingConfig } from '@/lib/api/pricing-config';
import { useApiQuery } from './use-api-query';
import type { OrgPricingConfigDto } from '@/lib/api/types';

export function usePricingConfig() {
  return useApiQuery<OrgPricingConfigDto>('pricing-config', fetchPricingConfig);
}
