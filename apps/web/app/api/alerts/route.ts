import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { parsePagination } from '@/lib/api/parse-pagination';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { alertService } from '@/server/services/alert-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const pagination = parsePagination(new URL(request.url).searchParams);

    return alertService.list({
      organizationId: context.organizationId,
      ...pagination,
    });
  });
}
