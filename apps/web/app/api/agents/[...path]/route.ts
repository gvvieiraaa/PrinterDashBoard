import { assertOrgAccess } from '@/lib/api/assert-org-access';

const AGENTS_URL = process.env.AGENTS_API_URL ?? 'http://127.0.0.1:8001';
const AGENTS_KEY = process.env.AGENTS_API_KEY ?? '';

interface RouteParams {
  params: Promise<{ path: string[] }>;
}

async function proxy(request: Request, pathSegments: string[]): Promise<Response> {
  await assertOrgAccess(request);

  const incomingUrl = new URL(request.url);
  const target = `${AGENTS_URL}/api/agents/${pathSegments.join('/')}${incomingUrl.search}`;

  const body = request.method !== 'GET' ? await request.text() : null;

  let res: Response;
  try {
    res = await fetch(target, {
      method: request.method,
      headers: { 'X-API-Key': AGENTS_KEY, 'Content-Type': 'application/json' },
      ...(body !== null ? { body } : {}),
    });
  } catch {
    return Response.json(
      { success: false, error: { message: 'Agents server is offline' } },
      { status: 502 },
    );
  }

  const json = await res.json();

  if (!res.ok) {
    const message =
      typeof json === 'object' && json !== null && 'detail' in json
        ? String((json as Record<string, unknown>).detail)
        : `HTTP ${res.status}`;
    return Response.json(
      { success: false, error: { message } },
      { status: res.status },
    );
  }

  return Response.json({ success: true, data: json });
}

export async function GET(request: Request, { params }: RouteParams): Promise<Response> {
  const { path } = await params;
  return proxy(request, path);
}

export async function POST(request: Request, { params }: RouteParams): Promise<Response> {
  const { path } = await params;
  return proxy(request, path);
}
