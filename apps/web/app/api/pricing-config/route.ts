import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { pricingConfigService } from '@/server/services/pricing-config-service';
import type { PricingRates } from '@/server/lib/pricing';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    return pricingConfigService.getConfig(context.organizationId);
  });
}

export async function PUT(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const body = (await request.json()) as PricingRates;
    return pricingConfigService.upsert(context.organizationId, body);
  });
}
