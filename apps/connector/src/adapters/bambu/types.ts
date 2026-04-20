import type { Logger } from 'pino';

import type { ConnectorEnv } from '../../config/env';

import type {
  BambuAdapterFile,
  BambuAdapterJob,
  BambuAdapterPrinter,
  BambuDispatchAdapter,
} from '@print-farm/shared';

export interface BambuAdapterFactoryArgs {
  env: ConnectorEnv;
  logger: Logger;
}

export interface MockJobSimulation {
  job: BambuAdapterJob;
  printer: BambuAdapterPrinter;
  file: BambuAdapterFile;
  startedAt: Date;
  durationMs: number;
  shouldFail: boolean;
  importReference: string;
  dispatchReference: string;
}

export type ConnectorBambuAdapter = BambuDispatchAdapter;
