import prisma from '../prisma/client.js';

export const toVectorLiteral = (embedding) => `[${embedding.join(',')}]`;

export const insertChunk = async (id, content, chunkIndex, embedding, documentId) => {
  const vectorLiteral = toVectorLiteral(embedding);
  await prisma.$executeRawUnsafe(
    `INSERT INTO "Chunk" (id, content, "chunkIndex", embedding, "documentId", "createdAt")
     VALUES ($1, $2, $3, $4::vector, $5, NOW())`,
    id,
    content,
    chunkIndex,
    vectorLiteral,
    documentId
  );
};

export const searchSimilarChunks = async (queryEmbedding, documentId, limit = 5) => {
  const vectorLiteral = toVectorLiteral(queryEmbedding);

  const results = await prisma.$queryRawUnsafe(
    `SELECT id, content, "chunkIndex",
            1 - (embedding <=> $1::vector) AS similarity
     FROM "Chunk"
     WHERE "documentId" = $2 AND embedding IS NOT NULL
     ORDER BY embedding <=> $1::vector
     LIMIT $3`,
    vectorLiteral,
    documentId,
    limit
  );

  return results;
};

export const searchAcrossUserDocuments = async (queryEmbedding, userId, limit = 10) => {
  const vectorLiteral = toVectorLiteral(queryEmbedding);

  const results = await prisma.$queryRawUnsafe(
    `SELECT c.id, c.content, c."chunkIndex", c."documentId",
            d.name AS "documentName", d."originalName",
            1 - (c.embedding <=> $1::vector) AS similarity
     FROM "Chunk" c
     JOIN "Document" d ON d.id = c."documentId"
     WHERE d."userId" = $2 AND d.status = 'COMPLETED' AND c.embedding IS NOT NULL
     ORDER BY c.embedding <=> $1::vector
     LIMIT $3`,
    vectorLiteral,
    userId,
    limit
  );

  return results;
};
