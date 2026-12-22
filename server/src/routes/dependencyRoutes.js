import { Router } from 'express';
import { deleteDependency, listAllDependencies } from '../controllers/dependencyController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listAllDependencies);
router.delete('/:id', deleteDependency);

export default router;
