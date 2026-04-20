import type { Prisma } from '@prisma/client';

import { db } from '@/lib/db';

export const connectorRepository = {
  findMany(organizationId: string) {
    return db.connectorNode.findMany({
      where: {
        organizationId,
      },
      orderBy: {
        updatedAt: 'desc',
      },
      include: {
        heartbeats: {
          take: 5,
          orderBy: {
            observedAt: 'desc',
          },
        },
      },
    });
  },

  findById(connectorId: string) {
    return db.connectorNode.findUnique({
      where: {
        id: connectorId,
      },
    });
  },

  register(data: Prisma.ConnectorNodeUncheckedCreateInput) {
    const updateData = {
      ...(data.status ? { status: data.status } : {}),
      version: data.version,
      ...(data.host !== undefined ? { host: data.host } : {}),
    };

    return db.connectorNode.upsert({
      where: {
        organizationId_name: {
          organizationId: data.organizationId,
          name: data.name,
        },
      },
      create: data,
      update: updateData,
    });
  },

  createHeartbeat(data: Prisma.ConnectorHeartbeatUncheckedCreateInput) {
    return db.connectorHeartbeat.create({
      data,
    });
  },

  update(connectorId: string, data: Prisma.ConnectorNodeUncheckedUpdateInput) {
    return db.connectorNode.update({
      where: {
        id: connectorId,
      },
      data,
    });
  },
};
