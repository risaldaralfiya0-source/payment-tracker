import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authRequired } from '../middleware/auth.js';
import { listPayments, createPayment, deletePayment } from '../controllers/paymentController.js';

const router = Router();
router.use(authRequired);

router.get('/', asyncHandler(listPayments));
router.post('/', asyncHandler(createPayment));
router.delete('/:id', asyncHandler(deletePayment));

export default router;
