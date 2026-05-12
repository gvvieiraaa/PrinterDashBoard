import { createFilamentSchema } from '@print-farm/shared';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { parsePagination } from '@/lib/api/parse-pagination';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { filamentService } from '@/server/services/filament-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const pagination = parsePagination(new URL(request.url).searchParams);
    return filamentService.list({ organizationId: context.organizationId, ...pagination });
  });
}

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const input = createFilamentSchema.parse(await request.json());
    return filamentService.create(context.organizationId, input);
  });
}
