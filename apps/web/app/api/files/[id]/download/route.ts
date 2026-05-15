import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { assertOrgAccess } from '@/lib/api/assert-org-access';
import { fileService } from '@/server/services/file-service';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteParams): Promise<Response> {
  const context = await assertOrgAccess(request);
  const { id } = await params;
  const file = await fileService.getById(context.organizationId, id);

  const dir = process.env.PRINT_FILES_DIR;
  if (!dir) {
    return new Response('PRINT_FILES_DIR is not configured on the server', { status: 500 });
  }

  let bytes: Buffer;
  try {
    bytes = await readFile(path.join(dir, file.storageKey));
  } catch {
    return new Response(`File not found on disk: ${file.storageKey}`, { status: 404 });
  }

  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      'content-type': file.mimeType,
      'content-disposition': `attachment; filename="${file.name}"`,
      'content-length': String(bytes.length),
    },
  });
}
