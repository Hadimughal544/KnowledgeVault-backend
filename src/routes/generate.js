import express from 'express';
import { generate } from '../controllers/generateController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);
router.post('/', generate);

export default router;
