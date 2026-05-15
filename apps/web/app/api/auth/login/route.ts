import { NextResponse } from 'next/server';
import { z } from 'zod';

import { db } from '@/lib/db';
import { UnauthorizedError } from '@/lib/errors';
import { verifyPassword } from '@/lib/auth/password';
import { signSession, SESSION_COOKIE } from '@/lib/auth/session';
import { env } from '@/lib/env';

const loginSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(1),
});

const ttlSeconds = env.AUTH_SESSION_TTL_HOURS * 60 * 60;

export async function POST(request: Request): Promise<Response> {
  try {
    const body = loginSchema.parse(await request.json());

    const user = await db.user.findUnique({ where: { email: body.email } });

    // Always verify to prevent timing-based user enumeration
    const DUMMY_HASH = '$2b$10$invalidhashpaddingtoensureconstanttimeverification000000';
    const ok = await verifyPassword(body.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedError('Invalid email or password');

    const token = await signSession({
      userId: user.id,
      organizationId: user.organizationId,
      role: user.role,
    });

    await db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await db.auditLog.create({
      data: {
        organizationId: user.organizationId,
        userId: user.id,
        action: 'auth.login',
        resourceType: 'User',
        resourceId: user.id,
      },
    });

    const response = NextResponse.json({
      success: true,
      data: { id: user.id, email: user.email, name: user.name, role: user.role },
    });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: ttlSeconds,
    });

    return response;
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: error.flatten() } },
        { status: 400 },
      );
    }
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { success: false, error: { code: error.code, message: error.message, details: null } },
        { status: 401 },
      );
    }
    return NextResponse.json(
      { success: false, error: { code: 'INTERNAL_ERROR', message: 'Unexpected error', details: null } },
      { status: 500 },
    );
  }
}
