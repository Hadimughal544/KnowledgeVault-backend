import prisma from '../prisma/client.js';
import { generateFromDocument } from '../services/rag.js';

const GENERATION_PROMPTS = {
  summary: 'Provide a comprehensive summary of this document. Include the main topics, key points, and conclusions. Use clear headings and bullet points where appropriate.',
  flashcards: 'Generate 10 study flashcards from this document. Return ONLY valid JSON array with objects having "question" and "answer" fields. No markdown, no code fences.',
  mcq: 'Generate 5 multiple-choice questions from this document. Return ONLY valid JSON array with objects having "question", "options" (array of 4 strings), and "correctIndex" (0-3). No markdown, no code fences.',
  insights: 'Extract the top 5-7 key insights from this document. Return ONLY valid JSON array of strings. No markdown, no code fences.',
  notes: 'Create structured study notes from this document. Use clear headings, bullet points, and highlight important concepts. Format in markdown.',
};

export const generate = async (req, res) => {
  const { documentId, type } = req.body;

  if (!documentId || !type) {
    return res.status(400).json({ error: 'documentId and type are required.' });
  }

  const prompt = GENERATION_PROMPTS[type];
  if (!prompt) {
    return res.status(400).json({
      error: 'Invalid type. Allowed: summary, flashcards, mcq, insights, notes.',
    });
  }

  try {
    const document = await prisma.document.findFirst({
      where: { id: documentId, userId: req.userId },
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    if (document.status !== 'COMPLETED') {
      return res.status(400).json({ error: 'Document is not ready yet.' });
    }

    const content = await generateFromDocument(documentId, prompt);

    let parsed = content;
    if (['flashcards', 'mcq', 'insights'].includes(type)) {
      try {
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        parsed = JSON.parse(jsonMatch ? jsonMatch[0] : content);
      } catch {
        parsed = content;
      }
    }

    return res.json({ type, content: parsed, documentId });
  } catch (error) {
    console.error('Generate error:', error);
    return res.status(500).json({ error: 'Unable to generate content.' });
  }
};
