import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { parsePagination } from '@/lib/api/parse-pagination';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { printerService } from '@/server/services/printer-service';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(request: Request, { params }: RouteParams): Promise<Response> {
  return safeRouteHandler(async () => {
    await assertOrgAccess(request);
    const { id } = await params;
    const pagination = parsePagination(new URL(request.url).searchParams);

    return printerService.listSnapshots(id, pagination.skip, pagination.take);
  });
}
