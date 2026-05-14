import type { Logger } from 'pino';

import { SnapmakerHttpAdapter } from './snapmaker-http-adapter';

export function createSnapmakerAdapter(args: { logger: Logger }): SnapmakerHttpAdapter {
  return new SnapmakerHttpAdapter(args.logger);
}
