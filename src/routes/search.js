import express from 'express';
import { searchDocument, searchAll } from '../controllers/searchController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);
router.post('/document', searchDocument);
router.post('/all', searchAll);

export default router;
