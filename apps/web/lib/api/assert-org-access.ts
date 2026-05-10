import { db } from '@/lib/db';
import { ForbiddenError, NotFoundError } from '@/lib/errors';
import { readSessionCookie } from '@/lib/auth/session';

export interface RequestContext {
  organizationId: string;
  userId: string | null;
}

export async function assertOrgAccess(request: Request): Promise<RequestContext> {
  const session = await readSessionCookie();
  if (session) {
    return { organizationId: session.organizationId, userId: session.userId };
  }

  const headerOrganizationId = request.headers.get('x-organization-id');
  const headerUserId = request.headers.get('x-user-id');

  const organization = headerOrganizationId
    ? await db.organization.findUnique({ where: { id: headerOrganizationId } })
    : await db.organization.findFirst({ orderBy: { createdAt: 'asc' } });

  if (!organization) {
    throw new NotFoundError('Organization not found');
  }

  if (!headerUserId) {
    return { organizationId: organization.id, userId: null };
  }

  const user = await db.user.findUnique({ where: { id: headerUserId } });

  if (user?.organizationId !== organization.id) {
    throw new ForbiddenError('User does not belong to this organization');
  }

  return { organizationId: organization.id, userId: user.id };
}
