import { generateEmbedding, generateText } from './gemini.js';
import { searchSimilarChunks } from './vectorSearch.js';

const RAG_SYSTEM_PROMPT = `You are KnowledgeVault, an AI assistant that answers questions based ONLY on the provided document context.
Rules:
- Answer using only the context provided below. If the answer is not in the context, say "I couldn't find that information in the document."
- Be clear, accurate, and helpful.
- When summarizing, capture the key points concisely.
- When explaining, use simple language unless the user asks for technical detail.
- Cite relevant parts of the context when helpful.`;

export const buildContext = (chunks) =>
  chunks
    .map((c, i) => `[Source ${i + 1}]\n${c.content}`)
    .join('\n\n---\n\n');

export const answerQuestion = async (question, documentId, topK = 5) => {
  const queryEmbedding = await generateEmbedding(question, 'RETRIEVAL_QUERY');
  const chunks = await searchSimilarChunks(queryEmbedding, documentId, topK);

  if (!chunks || chunks.length === 0) {
    return {
      answer: 'This document has no processed content yet. Please wait for processing to complete.',
      sources: [],
    };
  }

  const context = buildContext(chunks);
  const prompt = `Context from the document:\n\n${context}\n\n---\n\nUser question: ${question}\n\nAnswer:`;

  const answer = await generateText(prompt, RAG_SYSTEM_PROMPT);

  return {
    answer,
    sources: chunks.map((c) => ({
      content: c.content,
      chunkIndex: c.chunkIndex,
      similarity: Number(c.similarity),
    })),
  };
};

export const generateFromDocument = async (documentId, instruction, topK = 8) => {
  const queryEmbedding = await generateEmbedding(instruction, 'RETRIEVAL_QUERY');
  const chunks = await searchSimilarChunks(queryEmbedding, documentId, topK);

  if (!chunks || chunks.length === 0) {
    throw new Error('Document has no processed content yet.');
  }

  const context = buildContext(chunks);
  const prompt = `Document context:\n\n${context}\n\n---\n\nTask: ${instruction}`;

  return generateText(prompt, RAG_SYSTEM_PROMPT);
};
