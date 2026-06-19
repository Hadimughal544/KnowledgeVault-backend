import path from 'path';
import prisma from '../prisma/client.js';
import { queueDocumentForProcessing } from '../services/documentProcessor.js';
import { uploadFile, deleteFile } from '../services/storage.js';

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md', '.markdown']);

export const uploadDocument = async (req, res) => {
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'A document file is required.' });
  }

  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_MIMES.has(file.mimetype) && !ALLOWED_EXTENSIONS.has(ext)) {
    return res.status(400).json({
      error: 'Unsupported file type. Allowed: PDF, DOCX, TXT, Markdown.',
    });
  }

  let document = null;

  try {
    document = await prisma.document.create({
      data: {
        name: path.parse(file.originalname).name,
        originalName: file.originalname,
        mimeType: file.mimetype || 'application/octet-stream',
        filePath: '',
        fileSize: file.size,
        userId: req.userId,
        status: 'PENDING',
        statusMessage: 'Uploading to storage...',
      },
    });

    const storagePath = await uploadFile(
      req.userId,
      document.id,
      file.originalname,
      file.buffer,
      file.mimetype
    );

    document = await prisma.document.update({
      where: { id: document.id },
      data: {
        filePath: storagePath,
        statusMessage: 'Queued for processing...',
      },
    });

    await queueDocumentForProcessing(document.id, storagePath);

    return res.status(201).json({
      message: 'Document uploaded and queued for processing.',
      document: {
        id: document.id,
        name: document.name,
        originalName: document.originalName,
        status: document.status,
        statusMessage: document.statusMessage,
        createdAt: document.createdAt,
      },
    });
  } catch (error) {
    console.error('Upload document error:', error);

    if (document?.id) {
      try {
        if (document.filePath) await deleteFile(document.filePath);
        await prisma.document.delete({ where: { id: document.id } });
      } catch (cleanupError) {
        console.error('Upload cleanup error:', cleanupError);
      }
    }

    return res.status(500).json({ error: 'Unable to upload document.' });
  }
};

export const listDocuments = async (req, res) => {
  try {
    const documents = await prisma.document.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        originalName: true,
        mimeType: true,
        fileSize: true,
        status: true,
        statusMessage: true,
        chunkCount: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return res.json({ documents });
  } catch (error) {
    console.error('List documents error:', error);
    return res.status(500).json({ error: 'Unable to fetch documents.' });
  }
};

export const getDocument = async (req, res) => {
  const { id } = req.params;

  try {
    const document = await prisma.document.findFirst({
      where: { id, userId: req.userId },
      select: {
        id: true,
        name: true,
        originalName: true,
        mimeType: true,
        fileSize: true,
        status: true,
        statusMessage: true,
        chunkCount: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    return res.json({ document });
  } catch (error) {
    console.error('Get document error:', error);
    return res.status(500).json({ error: 'Unable to fetch document.' });
  }
};

export const deleteDocument = async (req, res) => {
  const { id } = req.params;

  try {
    const document = await prisma.document.findFirst({
      where: { id, userId: req.userId },
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    if (document.filePath) {
      try {
        await deleteFile(document.filePath);
      } catch (storageError) {
        console.error('Storage delete error:', storageError);
      }
    }

    await prisma.document.delete({ where: { id } });

    return res.json({ message: 'Document deleted.' });
  } catch (error) {
    console.error('Delete document error:', error);
    return res.status(500).json({ error: 'Unable to delete document.' });
  }
};

export const getStats = async (req, res) => {
  try {
    const [total, completed, processing, failed] = await Promise.all([
      prisma.document.count({ where: { userId: req.userId } }),
      prisma.document.count({ where: { userId: req.userId, status: 'COMPLETED' } }),
      prisma.document.count({
        where: { userId: req.userId, status: { in: ['PENDING', 'PROCESSING'] } },
      }),
      prisma.document.count({ where: { userId: req.userId, status: 'FAILED' } }),
    ]);

    const totalChunks = await prisma.chunk.count({
      where: { document: { userId: req.userId } },
    });

    return res.json({ stats: { total, completed, processing, failed, totalChunks } });
  } catch (error) {
    console.error('Get stats error:', error);
    return res.status(500).json({ error: 'Unable to fetch stats.' });
  }
};
