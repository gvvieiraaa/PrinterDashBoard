import type { MarketplaceOrderDto, PaginatedResponse } from './types';

export async function fetchMarketplaceOrders(params: {
  platform?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<MarketplaceOrderDto>> {
  const url = new URL('/api/marketplace/orders', window.location.origin);
  if (params.platform) url.searchParams.set('platform', params.platform);
  if (params.page !== undefined) url.searchParams.set('page', String(params.page));
  if (params.pageSize !== undefined) url.searchParams.set('pageSize', String(params.pageSize));

  const res = await fetch(url.toString());
  const json = (await res.json()) as { success: boolean; data: PaginatedResponse<MarketplaceOrderDto>; error?: { message: string } };
  if (!json.success) throw new Error(json.error?.message ?? 'Failed to fetch marketplace orders');
  return json.data;
}
