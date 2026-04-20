import { db } from '@/lib/db';

export const dashboardService = {
  async getOverview(organizationId: string) {
    const [summary, printers, recentEvents, recentQueueEntries, recentJobs] = await Promise.all([
      Promise.all([
        db.printer.count({
          where: {
            organizationId,
          },
        }),
        db.printer.count({
          where: {
            organizationId,
            status: 'PRINTING',
          },
        }),
        db.job.count({
          where: {
            organizationId,
            status: 'COMPLETED',
          },
        }),
        db.alert.count({
          where: {
            organizationId,
            resolvedAt: null,
          },
        }),
        db.queueEntry.count({
          where: {
            organizationId,
            completedAt: null,
            cancelledAt: null,
          },
        }),
      ]),
      db.printer.findMany({
        where: {
          organizationId,
        },
        orderBy: {
          name: 'asc',
        },
        include: {
          alerts: {
            where: {
              resolvedAt: null,
            },
            orderBy: {
              createdAt: 'desc',
            },
            take: 3,
          },
          snapshots: {
            orderBy: {
              capturedAt: 'desc',
            },
            take: 1,
          },
          jobs: {
            where: {
              status: {
                in: ['READY', 'DISPATCHING', 'PRINTING', 'PAUSED'],
              },
            },
            orderBy: {
              updatedAt: 'desc',
            },
            take: 1,
            include: {
              fileAsset: true,
            },
          },
        },
      }),
      db.printerEvent.findMany({
        where: {
          printer: {
            organizationId,
          },
        },
        orderBy: {
          occurredAt: 'desc',
        },
        take: 12,
        include: {
          printer: true,
        },
      }),
      db.queueEntry.findMany({
        where: {
          organizationId,
          completedAt: null,
          cancelledAt: null,
        },
        orderBy: [{ priority: 'desc' }, { position: 'asc' }, { enqueuedAt: 'asc' }],
        take: 8,
        include: {
          job: {
            include: {
              project: true,
            },
          },
          printer: true,
        },
      }),
      db.job.findMany({
        where: {
          organizationId,
        },
        orderBy: {
          updatedAt: 'desc',
        },
        take: 6,
        include: {
          printer: true,
          queueEntries: {
            orderBy: {
              createdAt: 'desc',
            },
            take: 1,
          },
        },
      }),
    ]);

    const [printerCount, printingCount, completedJobs, alertCount, queueCount] = summary;

    return {
      kpis: {
        printerCount,
        printingCount,
        completedJobs,
        alertCount,
        queueCount,
      },
      printers,
      recentEvents,
      recentQueueEntries,
      recentJobs,
    };
  },
};
