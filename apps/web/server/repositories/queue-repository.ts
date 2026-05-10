import type { JobStatus, Prisma, QueuePriority } from '@prisma/client';

import { db } from '@/lib/db';

export const queueRepository = {
  buildJobFilters(args: {
    jobStatus?: JobStatus | undefined;
    material?: string | undefined;
    search?: string | undefined;
  }): Prisma.JobWhereInput | undefined {
    const jobFilters: Prisma.JobWhereInput = {
      ...(args.jobStatus ? { status: args.jobStatus } : {}),
      ...(args.material ? { requiredMaterial: args.material } : {}),
      ...(args.search
        ? {
            OR: [
              {
                title: {
                  contains: args.search,
                  mode: 'insensitive',
                },
              },
              {
                project: {
                  name: {
                    contains: args.search,
                    mode: 'insensitive',
                  },
                },
              },
            ],
          }
        : {}),
    };

    return Object.keys(jobFilters).length > 0 ? jobFilters : undefined;
  },

  findById(queueEntryId: string) {
    return db.queueEntry.findUnique({
      where: {
        id: queueEntryId,
      },
      include: {
        job: true,
        printer: true,
      },
    });
  },

  findMany(args: {
    organizationId: string;
    printerId?: string | null;
    skip: number;
    take: number;
    priority?: QueuePriority | undefined;
    jobStatus?: JobStatus | undefined;
    material?: string | undefined;
    search?: string | undefined;
  }) {
    const jobFilters = this.buildJobFilters(args);

    return db.queueEntry.findMany({
      where: {
        organizationId: args.organizationId,
        cancelledAt: null,
        completedAt: null,
        ...(args.printerId === undefined ? {} : { printerId: args.printerId }),
        ...(args.priority ? { priority: args.priority } : {}),
        ...(jobFilters ? { job: jobFilters } : {}),
      },
      skip: args.skip,
      take: args.take,
      orderBy: [{ priority: 'desc' }, { position: 'asc' }, { enqueuedAt: 'asc' }],
      include: {
        job: {
          include: {
            project: true,
            printer: true,
          },
        },
        printer: true,
        lockedByConnector: true,
      },
    });
  },

  count(args: {
    organizationId: string;
    printerId?: string | null;
    priority?: QueuePriority | undefined;
    jobStatus?: JobStatus | undefined;
    material?: string | undefined;
    search?: string | undefined;
  }) {
    const jobFilters = this.buildJobFilters(args);

    return db.queueEntry.count({
      where: {
        organizationId: args.organizationId,
        cancelledAt: null,
        completedAt: null,
        ...(args.printerId === undefined ? {} : { printerId: args.printerId }),
        ...(args.priority ? { priority: args.priority } : {}),
        ...(jobFilters ? { job: jobFilters } : {}),
      },
    });
  },

  findLatestForJob(jobId: string) {
    return db.queueEntry.findFirst({
      where: {
        jobId,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  },

  getNextPosition(organizationId: string, printerId: string | null) {
    return db.queueEntry.count({
      where: {
        organizationId,
        printerId,
        cancelledAt: null,
        completedAt: null,
      },
    });
  },

  create(data: Prisma.QueueEntryUncheckedCreateInput) {
    return db.queueEntry.create({
      data,
    });
  },

  update(queueEntryId: string, data: Prisma.QueueEntryUncheckedUpdateInput) {
    return db.queueEntry.update({
      where: {
        id: queueEntryId,
      },
      data,
    });
  },

  lock(queueEntryId: string, data: Prisma.QueueEntryUncheckedUpdateInput) {
    return db.queueEntry.update({
      where: {
        id: queueEntryId,
      },
      data,
    });
  },

  cancelEntry(queueEntryId: string) {
    return db.queueEntry.update({
      where: { id: queueEntryId },
      data: { cancelledAt: new Date() },
    });
  },

  reorder(entries: { queueEntryId: string; position: number }[]) {
    return db.$transaction(
      entries.map((entry) =>
        db.queueEntry.update({
          where: {
            id: entry.queueEntryId,
          },
          data: {
            position: entry.position,
          },
        }),
      ),
    );
  },

  findNextDispatchCandidate(organizationId: string, printerId?: string | null) {
    return db.queueEntry.findFirst({
      where: {
        organizationId,
        cancelledAt: null,
        completedAt: null,
        dispatchedAt: null,
        OR: [
          {
            lockedAt: null,
          },
          {
            lockExpiresAt: {
              lt: new Date(),
            },
          },
        ],
        ...(printerId === undefined ? {} : { printerId }),
        job: {
          status: {
            in: ['READY', 'QUEUED'],
          },
        },
      },
      orderBy: [{ priority: 'desc' }, { position: 'asc' }, { enqueuedAt: 'asc' }],
      include: {
        job: {
          include: {
            fileAsset: true,
            printProfile: true,
            printer: true,
          },
        },
        printer: true,
      },
    });
  },
};
