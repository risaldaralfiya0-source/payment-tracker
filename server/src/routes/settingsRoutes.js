import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authRequired } from '../middleware/auth.js';
import { getSettings, updateSettings } from '../controllers/settingsController.js';

const router = Router();
router.use(authRequired);
router.get('/', asyncHandler(getSettings));
router.put('/', asyncHandler(updateSettings));
export default router;
