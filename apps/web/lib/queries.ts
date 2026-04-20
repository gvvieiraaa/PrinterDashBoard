import { subDays } from 'date-fns';

import { db } from './db';

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export async function getDashboardData() {
  const organization = await db.organization.findFirst({
    include: {
      connectors: {
        orderBy: {
          updatedAt: 'desc',
        },
        include: {
          heartbeats: {
            take: 1,
            orderBy: {
              observedAt: 'desc',
            },
          },
        },
      },
      _count: {
        select: {
          printers: true,
          jobs: true,
          alerts: true,
          users: true,
        },
      },
    },
  });

  const [printerStatusCounts, jobStatusCounts, activeQueueCount, recentEvents] = await Promise.all([
    db.printer.groupBy({
      by: ['status'],
      _count: {
        status: true,
      },
    }),
    db.job.groupBy({
      by: ['status'],
      _count: {
        status: true,
      },
    }),
    db.queueEntry.count({
      where: {
        dispatchedAt: null,
        cancelledAt: null,
        completedAt: null,
      },
    }),
    db.printerEvent.findMany({
      take: 8,
      orderBy: {
        occurredAt: 'desc',
      },
      include: {
        printer: true,
      },
    }),
  ]);

  return {
    organization,
    printerStatusCounts,
    jobStatusCounts,
    activeQueueCount,
    recentEvents,
  };
}

export async function getPrintersPageData() {
  return db.printer.findMany({
    orderBy: {
      name: 'asc',
    },
    include: {
      location: true,
      snapshots: {
        take: 1,
        orderBy: {
          capturedAt: 'desc',
        },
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
      alerts: {
        where: {
          resolvedAt: null,
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 3,
      },
    },
  });
}

export async function getJobsPageData() {
  return db.job.findMany({
    take: 20,
    orderBy: {
      createdAt: 'desc',
    },
    include: {
      printer: true,
      project: true,
      fileAsset: true,
      attempts: {
        orderBy: {
          startedAt: 'desc',
        },
        take: 1,
        include: {
          connectorNode: true,
        },
      },
      queueEntries: {
        orderBy: {
          enqueuedAt: 'desc',
        },
        take: 1,
      },
    },
  });
}

export async function getQueuePageData() {
  return db.queueEntry.findMany({
    where: {
      cancelledAt: null,
      completedAt: null,
    },
    orderBy: [{ priority: 'desc' }, { position: 'asc' }, { enqueuedAt: 'asc' }],
    include: {
      job: {
        include: {
          project: true,
        },
      },
      printer: true,
    },
  });
}

export async function getAnalyticsPageData() {
  const rangeStart = startOfDay(subDays(new Date(), 6));
  const jobs = await db.job.findMany({
    where: {
      createdAt: {
        gte: rangeStart,
      },
    },
    orderBy: {
      createdAt: 'asc',
    },
    select: {
      status: true,
      createdAt: true,
    },
  });

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = startOfDay(subDays(new Date(), 6 - index));
    const key = date.toISOString().slice(0, 10);

    return {
      date: key,
      completedJobs: 0,
      failedJobs: 0,
    };
  });

  const dayMap = new Map(days.map((day) => [day.date, day]));

  for (const job of jobs) {
    const key = startOfDay(job.createdAt).toISOString().slice(0, 10);
    const point = dayMap.get(key);

    if (!point) {
      continue;
    }

    if (job.status === 'COMPLETED') {
      point.completedJobs += 1;
    }

    if (job.status === 'FAILED') {
      point.failedJobs += 1;
    }
  }

  const printerUtilization = await db.printer.findMany({
    orderBy: {
      name: 'asc',
    },
    include: {
      jobs: {
        where: {
          status: {
            in: ['PRINTING', 'COMPLETED'],
          },
        },
        select: {
          id: true,
        },
      },
    },
  });

  return {
    throughput: days,
    printerUtilization: printerUtilization.map((printer) => ({
      name: printer.name,
      jobs: printer.jobs.length,
      status: printer.status,
    })),
  };
}

export async function getAdminPageData() {
  const organization = await db.organization.findFirst({
    include: {
      users: {
        orderBy: {
          createdAt: 'asc',
        },
      },
      connectors: {
        include: {
          heartbeats: {
            take: 1,
            orderBy: {
              observedAt: 'desc',
            },
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      },
      alerts: {
        orderBy: {
          createdAt: 'desc',
        },
        take: 10,
      },
      auditLogs: {
        orderBy: {
          createdAt: 'desc',
        },
        take: 10,
        include: {
          user: true,
        },
      },
    },
  });

  return organization;
}
