import { bootstrap } from './bootstrap';

async function main() {
  const app = await bootstrap();

  const shutdown = async (signal: NodeJS.Signals) => {
    await app.stop(signal);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void main().catch((error: unknown) => {
  console.error('Connector failed to start', error);
  process.exit(1);
});
