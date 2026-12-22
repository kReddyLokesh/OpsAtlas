import { Router } from 'express';
import {
  archiveRunbook,
  createRunbook,
  getRunbookById,
  listRunbooks,
  updateRunbook
} from '../controllers/runbookController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createRunbookSchema, updateRunbookSchema } from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

router.get('/', listRunbooks);
router.post('/', validateBody(createRunbookSchema), createRunbook);
router.get('/:id', getRunbookById);
router.patch('/:id', validateBody(updateRunbookSchema), updateRunbook);
router.delete('/:id', archiveRunbook);

export default router;
