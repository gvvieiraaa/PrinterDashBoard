import type { JobStatus, Prisma, QueuePriority } from '@prisma/client';

import { db } from '@/lib/db';

export const jobRepository = {
  findMany(args: {
    organizationId: string;
    skip: number;
    take: number;
    status?: JobStatus | undefined;
    priority?: QueuePriority | undefined;
    printerId?: string | null | undefined;
    search?: string | undefined;
  }) {
    return db.job.findMany({
      where: {
        organizationId: args.organizationId,
        ...(args.status ? { status: args.status } : {}),
        ...(args.priority ? { priority: args.priority } : {}),
        ...(args.printerId === undefined ? {} : { printerId: args.printerId }),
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
                {
                  fileAsset: {
                    name: {
                      contains: args.search,
                      mode: 'insensitive',
                    },
                  },
                },
              ],
            }
          : {}),
      },
      skip: args.skip,
      take: args.take,
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        printer: true,
        project: true,
        fileAsset: true,
        printProfile: true,
        queueEntries: {
          take: 1,
          orderBy: {
            createdAt: 'desc',
          },
        },
        attempts: {
          take: 3,
          orderBy: {
            startedAt: 'desc',
          },
        },
      },
    });
  },

  count(args: {
    organizationId: string;
    status?: JobStatus | undefined;
    priority?: QueuePriority | undefined;
    printerId?: string | null | undefined;
    search?: string | undefined;
  }) {
    return db.job.count({
      where: {
        organizationId: args.organizationId,
        ...(args.status ? { status: args.status } : {}),
        ...(args.priority ? { priority: args.priority } : {}),
        ...(args.printerId === undefined ? {} : { printerId: args.printerId }),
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
                {
                  fileAsset: {
                    name: {
                      contains: args.search,
                      mode: 'insensitive',
                    },
                  },
                },
              ],
            }
          : {}),
      },
    });
  },

  findById(organizationId: string, jobId: string) {
    return db.job.findFirst({
      where: {
        id: jobId,
        organizationId,
      },
      include: {
        printer: true,
        project: true,
        fileAsset: true,
        printProfile: true,
        createdBy: true,
        queueEntries: {
          orderBy: {
            createdAt: 'desc',
          },
        },
        attempts: {
          orderBy: {
            startedAt: 'desc',
          },
          include: {
            connectorNode: true,
          },
        },
      },
    });
  },

  create(data: Prisma.JobUncheckedCreateInput) {
    return db.job.create({
      data,
    });
  },

  update(jobId: string, data: Prisma.JobUncheckedUpdateInput) {
    return db.job.update({
      where: {
        id: jobId,
      },
      data,
    });
  },

  createAttempt(data: Prisma.JobAttemptUncheckedCreateInput) {
    return db.jobAttempt.create({
      data,
    });
  },

  getAttemptCount(jobId: string) {
    return db.jobAttempt.count({
      where: {
        jobId,
      },
    });
  },

  createQueueEntry(data: {
    organizationId: string;
    jobId: string;
    printerId: string | null;
    priority: QueuePriority;
    position: number;
    queueLabel: string;
    notes?: string | null;
  }) {
    return db.queueEntry.create({
      data,
    });
  },
};
