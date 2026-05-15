import { z } from 'zod';

const envSchema = z.object({
  CONNECTOR_ID: z.string().min(2).max(120),
  CONNECTOR_TOKEN: z.string().min(1),
  PLATFORM_API_URL: z.string().url(),
  POLL_INTERVAL_MS: z.coerce.number().int().positive().default(5000),
  HEARTBEAT_INTERVAL_MS: z.coerce.number().int().positive().default(15000),
  DOWNLOAD_DIR: z.string().min(1),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),
  BAMBU_ADAPTER: z.enum(['mock', 'dispatch', 'lan']).default('mock'),
});

export type ConnectorEnv = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): ConnectorEnv {
  return envSchema.parse({
    CONNECTOR_ID: source.CONNECTOR_ID,
    CONNECTOR_TOKEN: source.CONNECTOR_TOKEN,
    PLATFORM_API_URL: source.PLATFORM_API_URL,
    POLL_INTERVAL_MS: source.POLL_INTERVAL_MS,
    HEARTBEAT_INTERVAL_MS: source.HEARTBEAT_INTERVAL_MS,
    DOWNLOAD_DIR: source.DOWNLOAD_DIR,
    NODE_ENV: source.NODE_ENV,
    LOG_LEVEL: source.LOG_LEVEL,
    BAMBU_ADAPTER: source.BAMBU_ADAPTER,
  });
}
