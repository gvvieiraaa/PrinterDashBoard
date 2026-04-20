import { createPrinterSchema, printerStatusSchema } from '@print-farm/shared';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { parsePagination } from '@/lib/api/parse-pagination';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { printerService } from '@/server/services/printer-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const url = new URL(request.url);
    const pagination = parsePagination(url.searchParams);
    const statusValue = url.searchParams.get('status');
    const search = url.searchParams.get('search')?.trim() || undefined;

    return printerService.list({
      organizationId: context.organizationId,
      ...pagination,
      ...(statusValue ? { status: printerStatusSchema.parse(statusValue) } : {}),
      ...(search ? { search } : {}),
    });
  });
}

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const input = createPrinterSchema.parse(await request.json());

    return printerService.create({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      input,
    });
  });
}
