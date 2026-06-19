import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import prisma from '../prisma/client.js';
import { extractText } from './textExtractor.js';
import { splitIntoChunks } from '../utils/chunker.js';
import { generateEmbeddings } from './gemini.js';
import { insertChunk } from './vectorSearch.js';
import { getDocumentQueue } from '../config/queue.js';

export const processDocument = async (documentId, filePath) => {
  const document = await prisma.document.findUnique({ where: { id: documentId } });
  if (!document) throw new Error(`Document ${documentId} not found`);

  await prisma.document.update({
    where: { id: documentId },
    data: { status: 'PROCESSING', statusMessage: 'Extracting text...' },
  });

  try {
    const text = await extractText(filePath, document.mimeType);

    if (!text || text.trim().length < 10) {
      throw new Error('Could not extract meaningful text from the document.');
    }

    await prisma.document.update({
      where: { id: documentId },
      data: { statusMessage: 'Splitting into chunks...' },
    });

    const chunks = splitIntoChunks(text);

    if (chunks.length === 0) {
      throw new Error('No text chunks could be created from the document.');
    }

    await prisma.document.update({
      where: { id: documentId },
      data: { statusMessage: `Generating embeddings (${chunks.length} chunks)...` },
    });

    await prisma.chunk.deleteMany({ where: { documentId } });

    const batchSize = 5;
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      const embeddings = await generateEmbeddings(batch);

      for (let j = 0; j < batch.length; j++) {
        await insertChunk(uuidv4(), batch[j], i + j, embeddings[j], documentId);
      }

      await prisma.document.update({
        where: { id: documentId },
        data: {
          statusMessage: `Processing chunks ${Math.min(i + batchSize, chunks.length)}/${chunks.length}...`,
        },
      });
    }

    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: 'COMPLETED',
        statusMessage: 'Ready for AI chat and search.',
        chunkCount: chunks.length,
      },
    });

    console.log(`Document ${documentId} processed: ${chunks.length} chunks`);
  } catch (error) {
    console.error(`Document processing failed for ${documentId}:`, error);
    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: 'FAILED',
        statusMessage: error.message || 'Processing failed.',
      },
    });
    throw error;
  }
};

export const queueDocumentForProcessing = async (documentId, filePath) => {
  const documentQueue = getDocumentQueue();
  await documentQueue.add(
    'process-document',
    { documentId, filePath },
    {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: true,
      removeOnFail: false,
    }
  );
};

export const cleanupFile = (filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.error('File cleanup error:', err);
  }
};
