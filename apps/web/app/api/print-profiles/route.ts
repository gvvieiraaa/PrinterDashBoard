import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { parsePagination } from '@/lib/api/parse-pagination';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { printProfileRepository } from '@/server/repositories/print-profile-repository';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const pagination = parsePagination(new URL(request.url).searchParams);

    const [items, total] = await Promise.all([
      printProfileRepository.findMany({ organizationId: context.organizationId, skip: pagination.skip, take: pagination.take }),
      printProfileRepository.count(context.organizationId),
    ]);

    return { items, page: pagination.page, pageSize: pagination.pageSize, total };
  });
}
