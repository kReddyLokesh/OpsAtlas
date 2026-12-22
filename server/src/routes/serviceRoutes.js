import { Router } from 'express';
import { addDependency, listServiceDependencies } from '../controllers/dependencyController.js';
import {
  archiveService,
  createService,
  getServiceById,
  listServices,
  updateService
} from '../controllers/serviceController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  createDependencySchema,
  createServiceSchema,
  updateServiceSchema
} from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

router.get('/', listServices);
router.post('/', validateBody(createServiceSchema), createService);
router.get('/:id', getServiceById);
router.patch('/:id', validateBody(updateServiceSchema), updateService);
router.delete('/:id', archiveService);

router.get('/:id/dependencies', listServiceDependencies);
router.post('/:id/dependencies', validateBody(createDependencySchema), addDependency);

export default router;
