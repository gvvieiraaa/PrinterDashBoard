import { z } from 'zod';

import { assertMarketplaceAccess } from '@/lib/api/assert-marketplace-access';
import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { parsePagination } from '@/lib/api/parse-pagination';
import { marketplaceService } from '@/server/services/marketplace-service';

const PLATFORMS = ['mercadolivre', 'tiktokshop', 'shopee'] as const;

const forwardOrderSchema = z.object({
  platform: z.enum(PLATFORMS),
  orderId: z.string().min(1).max(120),
  sku: z.string().min(1).max(50),
  quantity: z.number().int().positive().max(100),
});

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    assertMarketplaceAccess(request);
    const context = await assertOrgAccess(request);
    const body = forwardOrderSchema.parse(await request.json());

    return marketplaceService.forwardOrder({
      organizationId: context.organizationId,
      platform: body.platform,
      externalOrderId: body.orderId,
      sku: body.sku,
      quantity: body.quantity,
    });
  });
}

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    assertMarketplaceAccess(request);
    const context = await assertOrgAccess(request);
    const url = new URL(request.url);
    const { page, pageSize } = parsePagination(url.searchParams);
    const platformParam = url.searchParams.get('platform');
    const platform =
      platformParam && (PLATFORMS as readonly string[]).includes(platformParam)
        ? platformParam
        : undefined;

    return marketplaceService.listOrders({
      organizationId: context.organizationId,
      ...(platform ? { platform } : {}),
      page,
      pageSize,
    });
  });
}
