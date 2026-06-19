import prisma from '../prisma/client.js';
import { answerQuestion } from '../services/rag.js';

export const chat = async (req, res) => {
  const { documentId, message } = req.body;

  if (!documentId || !message?.trim()) {
    return res.status(400).json({ error: 'documentId and message are required.' });
  }

  try {
    const document = await prisma.document.findFirst({
      where: { id: documentId, userId: req.userId },
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    if (document.status !== 'COMPLETED') {
      return res.status(400).json({
        error: 'Document is still processing. Please wait until it is ready.',
        status: document.status,
        statusMessage: document.statusMessage,
      });
    }

    const result = await answerQuestion(message.trim(), documentId);

    return res.json({
      answer: result.answer,
      sources: result.sources,
      documentId,
    });
  } catch (error) {
    console.error('Chat error:', error);
    const msg = error.message?.includes('GEMINI_API_KEY')
      ? 'AI service is not configured. Set GEMINI_API_KEY in backend/.env'
      : 'Unable to process your question.';
    return res.status(500).json({ error: msg });
  }
};
