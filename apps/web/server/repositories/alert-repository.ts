import { db } from '@/lib/db';

export const alertRepository = {
  findMany(args: { organizationId: string; skip: number; take: number }) {
    return db.alert.findMany({
      where: {
        organizationId: args.organizationId,
      },
      skip: args.skip,
      take: args.take,
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        printer: true,
        job: true,
        connectorNode: true,
      },
    });
  },

  count(organizationId: string) {
    return db.alert.count({
      where: {
        organizationId,
      },
    });
  },

  findById(organizationId: string, alertId: string) {
    return db.alert.findFirst({
      where: {
        id: alertId,
        organizationId,
      },
    });
  },

  resolve(alertId: string) {
    return db.alert.update({
      where: {
        id: alertId,
      },
      data: {
        resolvedAt: new Date(),
      },
    });
  },
};
