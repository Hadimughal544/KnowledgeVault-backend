import express from 'express';
import multer from 'multer';
import path from 'path';
import {
  uploadDocument,
  listDocuments,
  getDocument,
  deleteDocument,
  getStats,
} from '../controllers/documentController.js';
import { authenticate } from '../middleware/auth.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.pdf', '.docx', '.txt', '.md', '.markdown'];
    if (allowed.includes(ext)) {
      return cb(null, true);
    }
    cb(new Error('Only PDF, DOCX, TXT, and Markdown files are allowed.'));
  },
});

const router = express.Router();

router.use(authenticate);

router.get('/', listDocuments);
router.get('/stats', getStats);
router.get('/:id', getDocument);
router.post('/upload', upload.single('file'), uploadDocument);
router.delete('/:id', deleteDocument);

export default router;
