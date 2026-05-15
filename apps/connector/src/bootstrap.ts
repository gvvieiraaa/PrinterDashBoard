import { mkdir } from 'node:fs/promises';

import { createBambuAdapter } from './adapters/bambu';
import { MultiPrinterAdapter } from './adapters/multi-adapter';
import { createSnapmakerAdapter } from './adapters/snapmaker';
import { PlatformApiClient } from './client/platform-api-client';
import { loadEnv } from './config/env';
import { HeartbeatService } from './heartbeat/heartbeat-service';
import { JobDownloader } from './jobs/job-downloader';
import { JobLocker } from './jobs/job-locker';
import { JobPoller } from './jobs/job-poller';
import { JobRunner } from './jobs/job-runner';
import { createLogger } from './logger';
import { PrinterStateReporter } from './state/printer-state-reporter';
import { connectorVersion, type ConnectorRuntimeMetrics } from './types';

export async function bootstrap() {
  const env = loadEnv();
  await mkdir(env.DOWNLOAD_DIR, {
    recursive: true,
  });

  const logger = createLogger(env);
  const client = new PlatformApiClient(env, logger.child({ component: 'platform-api' }), connectorVersion);
  const connector = await client.identifyConnector();
  const connectorNodeId = connector.id;

  const downloader = new JobDownloader(client, env.DOWNLOAD_DIR, logger.child({ component: 'job-downloader' }));

  const bambuAdapter = createBambuAdapter(
    { env, logger: logger.child({ component: 'bambu-adapter' }) },
    downloader,
  );
  const snapmakerAdapter = createSnapmakerAdapter({
    logger: logger.child({ component: 'snapmaker-adapter' }),
  });
  const adapter = new MultiPrinterAdapter(
    bambuAdapter,
    snapmakerAdapter,
    logger.child({ component: 'multi-adapter' }),
  );

  const metrics: ConnectorRuntimeMetrics = {
    activeQueueLocks: 0,
    knownPrinterCount: 0,
    completedJobs: 0,
    failedJobs: 0,
    lastPollAt: null,
  };

  const locker = new JobLocker(client, connectorNodeId, logger.child({ component: 'job-locker' }));
  const reporter = new PrinterStateReporter(
    client,
    adapter,
    connectorNodeId,
    env.HEARTBEAT_INTERVAL_MS,
    logger.child({ component: 'printer-state-reporter' }),
  );
  const runner = new JobRunner(
    client,
    adapter,
    downloader,
    locker,
    connectorNodeId,
    logger.child({ component: 'job-runner' }),
    () => {
      metrics.completedJobs += 1;
      metrics.activeQueueLocks = locker.activeLockCount;
    },
    () => {
      metrics.failedJobs += 1;
      metrics.activeQueueLocks = locker.activeLockCount;
    },
  );
  const poller = new JobPoller(
    client,
    runner,
    env.POLL_INTERVAL_MS,
    logger.child({ component: 'job-poller' }),
    () => {
      metrics.lastPollAt = new Date();
      metrics.activeQueueLocks = locker.activeLockCount;
    },
  );
  const heartbeat = new HeartbeatService(
    client,
    connectorNodeId,
    env.HEARTBEAT_INTERVAL_MS,
    () => ({
      ...metrics,
      activeQueueLocks: locker.activeLockCount,
      knownPrinterCount: reporter.printerCount,
    }),
    logger.child({ component: 'heartbeat-service' }),
  );

  reporter.start();
  heartbeat.start();
  poller.start();

  logger.info(
    {
      connectorNodeId,
      connectorExternalId: env.CONNECTOR_ID,
      adapter: env.BAMBU_ADAPTER,
      platformApiUrl: env.PLATFORM_API_URL,
      downloadDir: env.DOWNLOAD_DIR,
    },
    'Connector bootstrap complete',
  );

  return {
    async stop(signal: NodeJS.Signals) {
      logger.info({ signal }, 'Stopping connector runtime');
      await Promise.all([poller.stop(), heartbeat.stop(), reporter.stop()]);
      logger.info('Connector runtime stopped');
      process.exit(0);
    },
  };
}
