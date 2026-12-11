import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authRequired } from '../middleware/auth.js';
import { listClients, getClient, createClient, updateClient, deleteClient } from '../controllers/clientController.js';

const router = Router();
router.use(authRequired);

router.get('/', asyncHandler(listClients));
router.get('/:id', asyncHandler(getClient));
router.post('/', asyncHandler(createClient));
router.put('/:id', asyncHandler(updateClient));
router.delete('/:id', asyncHandler(deleteClient));

export default router;
