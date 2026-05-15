import { NextResponse } from 'next/server';

import { db } from '@/lib/db';
import { readSessionCookie, SESSION_COOKIE } from '@/lib/auth/session';

export async function POST(): Promise<Response> {
  const session = await readSessionCookie();
  if (session) {
    try {
      await db.auditLog.create({
        data: {
          organizationId: session.organizationId,
          userId: session.userId,
          action: 'auth.logout',
          resourceType: 'User',
          resourceId: session.userId,
        },
      });
    } catch {
      // Audit failure must not block cookie clearing
    }
  }

  const response = NextResponse.json({ success: true, data: { ok: true } });
  response.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
