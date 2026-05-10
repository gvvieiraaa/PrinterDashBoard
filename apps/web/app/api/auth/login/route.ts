import { z } from 'zod';

import { db } from '@/lib/db';
import { UnauthorizedError } from '@/lib/errors';
import { verifyPassword } from '@/lib/auth/password';
import { setSessionCookie } from '@/lib/auth/session';
import { safeAction } from '@/lib/api/safe-action';

const loginSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(1),
});

export async function POST(request: Request): Promise<Response> {
  return safeAction(
    async ({ body }) => {
      const user = await db.user.findUnique({ where: { email: body.email } });
      if (!user) throw new UnauthorizedError('Invalid email or password');

      const ok = await verifyPassword(body.password, user.passwordHash);
      if (!ok) throw new UnauthorizedError('Invalid email or password');

      await setSessionCookie({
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

      return { id: user.id, email: user.email, name: user.name, role: user.role };
    },
    { request, bodySchema: loginSchema },
  );
}
