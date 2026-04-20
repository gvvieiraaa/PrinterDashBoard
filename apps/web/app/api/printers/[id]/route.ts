import { updatePrinterSchema } from '@print-farm/shared';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { printerService } from '@/server/services/printer-service';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;

    return printerService.getById(context.organizationId, id);
  });
}

export async function PATCH(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const { id } = await params;
    const input = updatePrinterSchema.parse(await request.json());

    return printerService.update({
      organizationId: context.organizationId,
      printerId: id,
      actorUserId: context.userId,
      input,
    });
  });
}
