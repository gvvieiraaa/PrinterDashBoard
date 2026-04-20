import pino, { type Logger, type LoggerOptions } from 'pino';

import type { ConnectorEnv } from './config/env';

export function createLogger(env: ConnectorEnv): Logger {
  const options: LoggerOptions = {
    level: env.LOG_LEVEL,
    base: {
      connectorExternalId: env.CONNECTOR_ID,
      environment: env.NODE_ENV,
      adapter: env.BAMBU_ADAPTER,
    },
  };

  if (env.NODE_ENV === 'development') {
    return pino({
      ...options,
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      },
    });
  }

  return pino(options);
}
