import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { connectorService } from '@/server/services/connector-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    return connectorService.list(context.organizationId);
  });
}
