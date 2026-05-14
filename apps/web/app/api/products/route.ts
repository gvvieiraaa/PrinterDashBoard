import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { parsePagination } from '@/lib/api/parse-pagination';
import { safeRouteHandler } from '@/lib/api/safe-action';
import { productService } from '@/server/services/product-service';

export async function GET(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const pagination = parsePagination(new URL(request.url).searchParams);
    return productService.list({
      organizationId: context.organizationId,
      page: pagination.page,
      pageSize: pagination.pageSize,
      skip: pagination.skip,
      take: pagination.take,
    });
  });
}

export async function POST(request: Request): Promise<Response> {
  return safeRouteHandler(async () => {
    const context = await assertOrgAccess(request);
    const body = (await request.json()) as {
      name: string;
      description?: string | null;
      fileAssetId: string;
      printProfileId: string;
      filamentId: string;
      weightGrams: number;
      estimatedPrintHours: number;
      estimatedLaborHours: number;
      suppliesCost: number;
      packagingCost: number;
    };
    return productService.create(context.organizationId, body);
  });
}
