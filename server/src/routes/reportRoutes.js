import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authRequired } from '../middleware/auth.js';
import { exportInvoicesCsv, exportPaymentsCsv } from '../controllers/reportController.js';

const router = Router();
router.use(authRequired);
router.get('/invoices.csv', asyncHandler(exportInvoicesCsv));
router.get('/payments.csv', asyncHandler(exportPaymentsCsv));
export default router;
