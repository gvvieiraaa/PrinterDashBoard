import { z } from 'zod';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { connectorService } from '@/server/services/connector-service';

const nextJobQuerySchema = z.object({
  organizationId: z.string().cuid().optional(),
  printerId: z.string().cuid().nullable().optional(),
});

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const url = new URL(request.url);
    const query = nextJobQuerySchema.parse({
      organizationId: url.searchParams.get('organizationId'),
      printerId: url.searchParams.get('printerId'),
    });

    return connectorService.getNextJob({
      organizationId: query.organizationId ?? context.organizationId,
      ...(query.printerId !== undefined ? { printerId: query.printerId } : {}),
    });
  });
}
