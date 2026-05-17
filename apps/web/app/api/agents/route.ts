import { assertOrgAccess } from '@/lib/api/assert-org-access';

const AGENTS_URL = process.env.AGENTS_API_URL ?? 'http://127.0.0.1:8001';
const AGENTS_KEY = process.env.AGENTS_API_KEY ?? '';

export async function GET(request: Request): Promise<Response> {
  await assertOrgAccess(request);

  let res: Response;
  try {
    res = await fetch(`${AGENTS_URL}/api/agents`, {
      headers: { 'X-API-Key': AGENTS_KEY },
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
    return Response.json({ success: false, error: { message } }, { status: res.status });
  }

  return Response.json({ success: true, data: json });
}
