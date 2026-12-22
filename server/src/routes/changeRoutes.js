import { Router } from 'express';
import { createChange, getChangeImpact, listChanges } from '../controllers/changeController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createChangeSchema } from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

router.get('/', listChanges);
router.post('/', validateBody(createChangeSchema), createChange);
router.get('/:id/impact', getChangeImpact);

export default router;
