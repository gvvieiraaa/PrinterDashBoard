import { db } from '@/lib/db';

export const adminRepository = {
  getOverview(organizationId: string) {
    return db.organization.findUnique({
      where: {
        id: organizationId,
      },
      include: {
        users: {
          orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
        },
        connectors: {
          include: {
            heartbeats: {
              take: 5,
              orderBy: {
                observedAt: 'desc',
              },
            },
          },
          orderBy: {
            updatedAt: 'desc',
          },
        },
        alerts: {
          where: {
            resolvedAt: null,
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 12,
          include: {
            printer: true,
            job: true,
            connectorNode: true,
          },
        },
        auditLogs: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 15,
          include: {
            user: true,
          },
        },
      },
    });
  },
};
