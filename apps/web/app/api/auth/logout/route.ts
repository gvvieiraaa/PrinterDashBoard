import { db } from '@/lib/db';
import { clearSessionCookie, readSessionCookie } from '@/lib/auth/session';
import { safeRouteHandler } from '@/lib/api/safe-action';

export async function POST(): Promise<Response> {
  return safeRouteHandler(async () => {
    const session = await readSessionCookie();
    if (session) {
      await db.auditLog.create({
        data: {
          organizationId: session.organizationId,
          userId: session.userId,
          action: 'auth.logout',
          resourceType: 'User',
          resourceId: session.userId,
        },
      });
    }
    await clearSessionCookie();
    return { ok: true };
  });
}
