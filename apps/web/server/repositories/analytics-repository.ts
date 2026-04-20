import { subDays } from 'date-fns';

import { db } from '@/lib/db';

export const analyticsRepository = {
  async getSummary(organizationId: string) {
    const [
      printers,
      jobs,
      alerts,
      queueEntries,
      printingPrinters,
      queuedUrgent,
      completedJobs,
      failedJobs,
      completedDurations,
    ] = await Promise.all([
      db.printer.count({
        where: {
          organizationId,
        },
      }),
      db.job.count({
        where: {
          organizationId,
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
      db.printer.count({
        where: {
          organizationId,
          status: 'PRINTING',
        },
      }),
      db.queueEntry.count({
        where: {
          organizationId,
          completedAt: null,
          cancelledAt: null,
          priority: 'URGENT',
        },
      }),
      db.job.count({
        where: {
          organizationId,
          status: 'COMPLETED',
        },
      }),
      db.job.count({
        where: {
          organizationId,
          status: 'FAILED',
        },
      }),
      db.job.findMany({
        where: {
          organizationId,
          status: 'COMPLETED',
          startedAt: {
            not: null,
          },
          completedAt: {
            not: null,
          },
        },
        select: {
          startedAt: true,
          completedAt: true,
        },
      }),
    ]);

    const printedHours = completedDurations.reduce((total, job) => {
      if (!job.startedAt || !job.completedAt) {
        return total;
      }

      return total + (job.completedAt.getTime() - job.startedAt.getTime()) / 3_600_000;
    }, 0);

    const successRate = completedJobs + failedJobs === 0 ? 0 : completedJobs / (completedJobs + failedJobs);

    return {
      printers,
      jobs,
      alerts,
      queueEntries,
      printingPrinters,
      queuedUrgent,
      successRate,
      printedHours,
    };
  },

  getPrinterAnalytics(organizationId: string) {
    return db.printer.findMany({
      where: {
        organizationId,
      },
      orderBy: {
        name: 'asc',
      },
      include: {
        jobs: {
          select: {
            id: true,
            status: true,
            startedAt: true,
            completedAt: true,
          },
        },
        snapshots: {
          take: 24,
          orderBy: {
            capturedAt: 'desc',
          },
        },
      },
    });
  },

  getJobAnalytics(organizationId: string) {
    return db.job.findMany({
      where: {
        organizationId,
        createdAt: {
          gte: subDays(new Date(), 30),
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
      select: {
        id: true,
        status: true,
        printerId: true,
        priority: true,
        createdAt: true,
        completedAt: true,
        failedAt: true,
        attempts: {
          select: {
            failureReason: true,
          },
        },
      },
    });
  },
};
