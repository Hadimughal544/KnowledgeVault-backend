import { Queue } from 'bullmq';
import IORedis from 'ioredis';

let connection = null;
let documentQueue = null;

const getConnection = () => {
  if (!connection) {
    connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });
  }
  return connection;
};

const getDocumentQueue = () => {
  if (!documentQueue) {
    documentQueue = new Queue('document-processing', { connection: getConnection() });
  }
  return documentQueue;
};

export { getConnection, getDocumentQueue };
