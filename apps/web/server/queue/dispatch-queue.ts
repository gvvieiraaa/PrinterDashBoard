import { queueNames } from '@print-farm/shared';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';


const redisUrl = process.env.REDIS_URL;

let queue: Queue | null = null;

function getQueue() {
  if (!redisUrl) {
    return null;
  }

  queue ??= new Queue(queueNames.connectorDispatch, {
    connection: new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
    }),
  });

  return queue;
}

export async function enqueueDispatchJob(payload: {
  jobId: string;
  queueEntryId: string;
  connectorNodeId?: string | null;
}) {
  const dispatchQueue = getQueue();

  if (!dispatchQueue) {
    return null;
  }

  return dispatchQueue.add('dispatch-job', payload);
}
