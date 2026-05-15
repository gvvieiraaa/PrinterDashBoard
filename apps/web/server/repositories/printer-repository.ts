import type { Prisma, PrinterStatus } from '@prisma/client';

import { db } from '@/lib/db';

export const printerRepository = {
  findMany(args: {
    organizationId: string;
    skip: number;
    take: number;
    status?: PrinterStatus | undefined;
    search?: string | undefined;
  }) {
    return db.printer.findMany({
      where: {
        organizationId: args.organizationId,
        ...(args.status ? { status: args.status } : {}),
        ...(args.search
          ? {
              OR: [
                {
                  name: {
                    contains: args.search,
                    mode: 'insensitive',
                  },
                },
                {
                  model: {
                    contains: args.search,
                    mode: 'insensitive',
                  },
                },
              ],
            }
          : {}),
      },
      skip: args.skip,
      take: args.take,
      orderBy: {
        name: 'asc',
      },
      include: {
        location: true,
        alerts: {
          where: {
            resolvedAt: null,
          },
          take: 3,
          orderBy: {
            createdAt: 'desc',
          },
        },
        snapshots: {
          take: 1,
          orderBy: {
            capturedAt: 'desc',
          },
        },
      },
    });
  },

  count(args: {
    organizationId: string;
    status?: PrinterStatus | undefined;
    search?: string | undefined;
  }) {
    return db.printer.count({
      where: {
        organizationId: args.organizationId,
        ...(args.status ? { status: args.status } : {}),
        ...(args.search
          ? {
              OR: [
                {
                  name: {
                    contains: args.search,
                    mode: 'insensitive',
                  },
                },
                {
                  model: {
                    contains: args.search,
                    mode: 'insensitive',
                  },
                },
              ],
            }
          : {}),
      },
    });
  },

  findById(organizationId: string, printerId: string) {
    return db.printer.findFirst({
      where: {
        id: printerId,
        organizationId,
      },
      include: {
        location: true,
        alerts: {
          where: { resolvedAt: null },
          take: 3,
          orderBy: { createdAt: 'desc' },
        },
        amsUnits: {
          include: {
            slots: {
              include: {
                filament: true,
              },
              orderBy: {
                slotNumber: 'asc',
              },
            },
          },
        },
        snapshots: {
          take: 10,
          orderBy: {
            capturedAt: 'desc',
          },
        },
      },
    });
  },

  create(data: Prisma.PrinterUncheckedCreateInput) {
    return db.printer.create({
      data,
    });
  },

  update(printerId: string, data: Prisma.PrinterUncheckedUpdateInput) {
    return db.printer.update({
      where: {
        id: printerId,
      },
      data,
    });
  },

  findEvents(printerId: string, skip: number, take: number) {
    return db.printerEvent.findMany({
      where: {
        printerId,
      },
      skip,
      take,
      orderBy: {
        occurredAt: 'desc',
      },
    });
  },

  findSnapshots(printerId: string, skip: number, take: number) {
    return db.printerStatusSnapshot.findMany({
      where: {
        printerId,
      },
      skip,
      take,
      orderBy: {
        capturedAt: 'desc',
      },
    });
  },

  createSnapshot(data: Prisma.PrinterStatusSnapshotUncheckedCreateInput) {
    return db.printerStatusSnapshot.create({
      data,
    });
  },

  createEvent(data: Prisma.PrinterEventUncheckedCreateInput) {
    return db.printerEvent.create({
      data,
    });
  },
};
