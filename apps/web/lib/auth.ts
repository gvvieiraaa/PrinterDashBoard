import { cache } from 'react';
import type { UserRole } from '@prisma/client';

import { db } from './db';
import { ForbiddenError, UnauthorizedError } from './errors';
import { readSessionCookie } from './auth/session';

export const getCurrentUser = cache(async () => {
  const session = await readSessionCookie();
  if (!session) return null;

  const user = await db.user.findUnique({
    where: { id: session.userId },
    include: { organization: true },
  });

  if (!user) return null;
  return user;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError('Authentication required');
  return user;
}

export async function requireRole(...allowed: UserRole[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!allowed.includes(user.role)) {
    throw new ForbiddenError(`Role ${user.role} not allowed for this action`);
  }
  return user;
}
