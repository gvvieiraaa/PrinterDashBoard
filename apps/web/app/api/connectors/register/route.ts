import { z } from 'zod';

import { connectorRegisterSchema } from '@print-farm/shared';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { connectorService } from '@/server/services/connector-service';

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const payload = z
      .object({
        organizationId: z.string().cuid().optional(),
        name: connectorRegisterSchema.shape.name,
        version: connectorRegisterSchema.shape.version,
        host: connectorRegisterSchema.shape.host,
      })
      .parse(await request.json());

    const input = connectorRegisterSchema.parse({
      ...payload,
      organizationId: payload.organizationId ?? context.organizationId,
    });

    return connectorService.register({ input });
  });
}
