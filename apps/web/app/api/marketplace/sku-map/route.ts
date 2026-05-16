import { assertMarketplaceAccess } from '@/lib/api/assert-marketplace-access';
import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { marketplaceService } from '@/server/services/marketplace-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    assertMarketplaceAccess(request);
    const context = await assertOrgAccess(request);
    return marketplaceService.getSkuMap(context.organizationId);
  });
}
