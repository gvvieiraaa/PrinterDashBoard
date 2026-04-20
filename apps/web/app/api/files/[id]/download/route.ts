import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { fileService } from '@/server/services/file-service';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(request: Request, { params }: RouteParams): Promise<Response> {
  const context = await assertOrgAccess(request);
  const { id } = await params;
  const file = await fileService.getById(context.organizationId, id);

  const body = JSON.stringify(
    {
      type: 'development-print-asset',
      fileAssetId: file.id,
      name: file.name,
      storageKey: file.storageKey,
      checksum: file.checksum,
      sizeBytes: file.sizeBytes,
      mimeType: file.mimeType,
      generatedAt: new Date().toISOString(),
    },
    null,
    2,
  );

  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/octet-stream',
      'content-disposition': `attachment; filename="${file.name}"`,
    },
  });
}
