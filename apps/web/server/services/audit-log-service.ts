import type { Prisma } from '@prisma/client';

import { db } from '@/lib/db';

export const auditLogService = {
  create(entry: {
    organizationId: string;
    userId?: string | null | undefined;
    action: string;
    resourceType: string;
    resourceId: string;
    metadata?: Record<string, unknown> | undefined;
  }) {
    return db.auditLog.create({
      data: {
        organizationId: entry.organizationId,
        userId: entry.userId ?? null,
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId,
        ...(entry.metadata
          ? { metadata: entry.metadata as Prisma.InputJsonValue }
          : {}),
      },
    });
  },
};
