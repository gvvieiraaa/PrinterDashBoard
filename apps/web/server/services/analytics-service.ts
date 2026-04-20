import { analyticsRepository } from '../repositories/analytics-repository';

export const analyticsService = {
  getSummary(organizationId: string) {
    return analyticsRepository.getSummary(organizationId);
  },

  async getPrinterAnalytics(organizationId: string) {
    const printers = await analyticsRepository.getPrinterAnalytics(organizationId);

    return printers.map((printer) => ({
      printerId: printer.id,
      name: printer.name,
      status: printer.status,
      utilizationJobs: printer.jobs.length,
      completedJobs: printer.jobs.filter((job) => job.status === 'COMPLETED').length,
      failedJobs: printer.jobs.filter((job) => job.status === 'FAILED').length,
      hoursPrinted: Number(
        printer.jobs
          .reduce((total, job) => {
            if (!job.startedAt || !job.completedAt) {
              return total;
            }

            return total + (job.completedAt.getTime() - job.startedAt.getTime()) / 3_600_000;
          }, 0)
          .toFixed(2),
      ),
      uptimePercent:
        printer.snapshots.length === 0
          ? 0
          : Number(
              (
                (printer.snapshots.filter((snapshot) => snapshot.connected).length /
                  printer.snapshots.length) *
                100
              ).toFixed(1),
            ),
      idlePercent:
        printer.snapshots.length === 0
          ? 0
          : Number(
              (
                (printer.snapshots.filter((snapshot) => snapshot.status === 'IDLE').length /
                  printer.snapshots.length) *
                100
              ).toFixed(1),
            ),
      latestProgressPercent: printer.snapshots[0]?.progressPercent ?? null,
    }));
  },

  async getJobAnalytics(organizationId: string) {
    const jobs = await analyticsRepository.getJobAnalytics(organizationId);

    const byFailureReason = jobs.reduce<Record<string, number>>((accumulator, job) => {
      for (const attempt of job.attempts) {
        const reason = attempt.failureReason ?? 'UNKNOWN';
        accumulator[reason] = (accumulator[reason] ?? 0) + 1;
      }

      return accumulator;
    }, {});

    const byPriority = jobs.reduce<Record<string, number>>((accumulator, job) => {
      accumulator[job.priority] = (accumulator[job.priority] ?? 0) + 1;
      return accumulator;
    }, {});

    const completed = jobs.filter((job) => job.status === 'COMPLETED').length;
    const failed = jobs.filter((job) => job.status === 'FAILED').length;

    return {
      total: jobs.length,
      successRate: completed + failed === 0 ? 0 : completed / (completed + failed),
      byStatus: jobs.reduce<Record<string, number>>((accumulator, job) => {
        accumulator[job.status] = (accumulator[job.status] ?? 0) + 1;
        return accumulator;
      }, {}),
      byPriority,
      byFailureReason,
      timeline: jobs.map((job) => ({
        id: job.id,
        status: job.status,
        printerId: job.printerId,
        priority: job.priority,
        createdAt: job.createdAt,
        completedAt: job.completedAt,
        failedAt: job.failedAt,
      })),
    };
  },
};
