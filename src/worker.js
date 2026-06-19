import 'dotenv/config';
import { Worker } from 'bullmq';
import { getConnection } from './config/queue.js';
import { processDocument } from './services/documentProcessor.js';

console.log('KnowledgeVault worker starting...');

const worker = new Worker(
  'document-processing',
  async (job) => {
    const { documentId, filePath } = job.data;
    console.log(`Processing document ${documentId}...`);
    await processDocument(documentId, filePath);
  },
  {
    connection: getConnection(),
    concurrency: 2,
  }
);

worker.on('completed', (job) => {
  console.log(`Job ${job.id} completed for document ${job.data.documentId}`);
});

worker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} failed:`, err.message);
});

worker.on('error', (err) => {
  console.error('Worker error:', err);
});

process.on('SIGTERM', async () => {
  await worker.close();
  process.exit(0);
});

console.log('Worker listening for document-processing jobs');
