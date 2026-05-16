'use client';

import { fetchMarketplaceOrders } from '@/lib/api/marketplace';
import { useApiQuery } from './use-api-query';
import type { MarketplaceOrderDto, PaginatedResponse } from '@/lib/api/types';

export function useMarketplaceOrders(platform?: string) {
  return useApiQuery<PaginatedResponse<MarketplaceOrderDto>>(
    `marketplace-orders-${platform ?? 'all'}`,
    () => fetchMarketplaceOrders({ ...(platform !== undefined && { platform }), pageSize: 50 }),
  );
}
