import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = process.env.GEMINI_API_KEY;
const modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

// text-embedding-001 / text-embedding-004 were retired by Google.
// gemini-embedding-001 is the supported replacement (768-dim recommended for RAG).
const embeddingModelName = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
const embeddingDimensions = Number(process.env.GEMINI_EMBEDDING_DIMENSIONS || 768);

const LEGACY_EMBEDDING_MODELS = new Set([
  'text-embedding-001',
  'text-embedding-004',
  'embedding-001',
]);

const resolveEmbeddingModel = () => {
  if (LEGACY_EMBEDDING_MODELS.has(embeddingModelName)) {
    console.warn(
      `[Gemini] "${embeddingModelName}" is retired. Using "gemini-embedding-001" instead.`
    );
    return 'gemini-embedding-001';
  }
  return embeddingModelName;
};

let genAI = null;

const getClient = () => {
  if (!apiKey || apiKey === 'your-gemini-api-key-here') {
    throw new Error('GEMINI_API_KEY is not configured. Add it to backend/.env');
  }
  if (!genAI) {
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
};

export const generateEmbedding = async (text, taskType = 'RETRIEVAL_DOCUMENT') => {
  if (!apiKey || apiKey === 'your-gemini-api-key-here') {
    throw new Error('GEMINI_API_KEY is not configured. Add it to backend/.env');
  }

  const model = resolveEmbeddingModel();

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        model: `models/${model}`,
        content: { parts: [{ text }] },
        taskType,
        outputDimensionality: embeddingDimensions,
      }),
    }
  );

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    const message = errBody?.error?.message || `Embedding request failed (${response.status})`;
    throw new Error(`[GoogleGenerativeAI Error]: ${message}`);
  }

  const data = await response.json();
  const embedding = data.embedding?.values;

  if (!embedding || embedding.length === 0) {
    throw new Error('Failed to generate embedding');
  }

  if (embedding.length !== embeddingDimensions) {
    throw new Error(
      `Expected ${embeddingDimensions}-dim embedding, got ${embedding.length}. ` +
        'Check GEMINI_EMBEDDING_DIMENSIONS matches your database vector size.'
    );
  }

  return embedding;
};

export const generateEmbeddings = async (texts, taskType = 'RETRIEVAL_DOCUMENT') => {
  const embeddings = [];
  for (const text of texts) {
    const embedding = await generateEmbedding(text, taskType);
    embeddings.push(embedding);
    await new Promise((r) => setTimeout(r, 100));
  }
  return embeddings;
};

export const generateText = async (prompt, systemInstruction) => {
  const client = getClient();
  const model = client.getGenerativeModel({
    model: modelName,
    systemInstruction,
  });

  const result = await model.generateContent(prompt);
  return result.response.text();
};
