import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { analyticsService } from '@/server/services/analytics-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    return analyticsService.getPrinterAnalytics(context.organizationId);
  });
}
