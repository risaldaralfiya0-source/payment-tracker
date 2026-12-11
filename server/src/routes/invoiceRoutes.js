import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authRequired } from '../middleware/auth.js';
import {
  listInvoices,
  getInvoice,
  createInvoice,
  updateInvoice,
  deleteInvoice,
  duplicateInvoice,
  markInvoiceSent,
} from '../controllers/invoiceController.js';

const router = Router();
router.use(authRequired);

router.get('/', asyncHandler(listInvoices));
router.get('/:id', asyncHandler(getInvoice));
router.post('/', asyncHandler(createInvoice));
router.put('/:id', asyncHandler(updateInvoice));
router.delete('/:id', asyncHandler(deleteInvoice));
router.post('/:id/duplicate', asyncHandler(duplicateInvoice));
router.post('/:id/mark-sent', asyncHandler(markInvoiceSent));

export default router;
