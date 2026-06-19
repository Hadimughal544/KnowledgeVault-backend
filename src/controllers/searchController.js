import prisma from '../prisma/client.js';
import { generateEmbedding } from '../services/gemini.js';
import { searchSimilarChunks, searchAcrossUserDocuments } from '../services/vectorSearch.js';

export const searchDocument = async (req, res) => {
  const { documentId, query, limit = 5 } = req.body;

  if (!documentId || !query?.trim()) {
    return res.status(400).json({ error: 'documentId and query are required.' });
  }

  try {
    const document = await prisma.document.findFirst({
      where: { id: documentId, userId: req.userId },
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    if (document.status !== 'COMPLETED') {
      return res.status(400).json({ error: 'Document is not ready for search yet.' });
    }

    const embedding = await generateEmbedding(query.trim(), 'RETRIEVAL_QUERY');
    const results = await searchSimilarChunks(embedding, documentId, Math.min(limit, 20));

    return res.json({
      query: query.trim(),
      documentId,
      results: results.map((r) => ({
        content: r.content,
        chunkIndex: r.chunkIndex,
        similarity: Number(r.similarity),
      })),
    });
  } catch (error) {
    console.error('Search error:', error);
    return res.status(500).json({ error: 'Unable to perform search.' });
  }
};

export const searchAll = async (req, res) => {
  const { query, limit = 10 } = req.body;

  if (!query?.trim()) {
    return res.status(400).json({ error: 'query is required.' });
  }

  try {
    const embedding = await generateEmbedding(query.trim(), 'RETRIEVAL_QUERY');
    const results = await searchAcrossUserDocuments(embedding, req.userId, Math.min(limit, 20));

    return res.json({
      query: query.trim(),
      results: results.map((r) => ({
        content: r.content,
        chunkIndex: r.chunkIndex,
        documentId: r.documentId,
        documentName: r.documentName,
        originalName: r.originalName,
        similarity: Number(r.similarity),
      })),
    });
  } catch (error) {
    console.error('Global search error:', error);
    return res.status(500).json({ error: 'Unable to perform search.' });
  }
};
