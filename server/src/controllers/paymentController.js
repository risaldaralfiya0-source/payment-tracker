import { z } from 'zod';
import prisma from '../config/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { deriveInvoiceStatus, round2 } from '../utils/invoice.js';

const paymentSchema = z.object({
  invoiceId: z.coerce.number().int().positive(),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  date: z.string().min(1, 'Payment date is required'),
  method: z.enum(['CASH', 'UPI', 'BANK', 'CARD']),
  notes: z.string().optional().nullable(),
});

async function refreshInvoiceStatus(invoiceId, tx = prisma) {
  const invoice = await tx.invoice.findUnique({ where: { id: invoiceId }, include: { payments: true } });
  if (!invoice) return;
  if (invoice.status === 'DRAFT') {
    // If a payment is recorded on a draft, promote it to SENT so status logic makes sense.
    // But better to block; we'll block in create.
    return;
  }
  const sum = invoice.payments.reduce((s, p) => s + Number(p.amount), 0);
  const derived = deriveInvoiceStatus({ ...invoice, status: invoice.status === 'DRAFT' ? 'SENT' : 'SENT' }, sum);
  const baseStatus = derived.status === 'OVERDUE' ? (sum > 0 ? 'PARTIALLY_PAID' : 'SENT') : derived.status;
  await tx.invoice.update({ where: { id: invoiceId }, data: { status: baseStatus } });
}

export async function listPayments(req, res) {
  const { invoiceId = '', method = '', from = '', to = '' } = req.query;
  const where = { userId: req.user.id };
  if (invoiceId) where.invoiceId = Number(invoiceId);
  if (method) where.method = String(method).toUpperCase();
  if (from || to) {
    where.date = {};
    if (from) where.date.gte = new Date(String(from));
    if (to) {
      const t = new Date(String(to));
      t.setHours(23, 59, 59, 999);
      where.date.lte = t;
    }
  }

  const payments = await prisma.payment.findMany({
    where,
    orderBy: { date: 'desc' },
    include: { invoice: { include: { client: true } } },
  });
  res.json({ payments });
}

export async function createPayment(req, res) {
  const data = paymentSchema.parse(req.body);

  const invoice = await prisma.invoice.findFirst({
    where: { id: data.invoiceId, userId: req.user.id },
    include: { payments: true },
  });
  if (!invoice) throw new HttpError(404, 'Invoice not found');
  if (invoice.status === 'DRAFT') throw new HttpError(400, 'Cannot record payment for a draft invoice. Mark it as sent first.');

  const paidSoFar = invoice.payments.reduce((s, p) => s + Number(p.amount), 0);
  const balance = round2(Number(invoice.total) - paidSoFar);
  if (Number(data.amount) > balance + 0.01) {
    throw new HttpError(400, `Payment amount exceeds balance due (${balance.toFixed(2)})`);
  }

  const date = new Date(data.date);
  if (Number.isNaN(date.getTime())) throw new HttpError(400, 'Invalid payment date');

  const payment = await prisma.$transaction(async (tx) => {
    const created = await tx.payment.create({
      data: {
        userId: req.user.id,
        invoiceId: data.invoiceId,
        amount: round2(data.amount),
        date,
        method: data.method,
        notes: data.notes?.trim() || null,
      },
      include: { invoice: { include: { client: true } } },
    });

    const inv = await tx.invoice.findUnique({ where: { id: data.invoiceId }, include: { payments: true } });
    const sum = inv.payments.reduce((s, p) => s + Number(p.amount), 0);
    const derived = deriveInvoiceStatus({ ...inv, status: 'SENT' }, sum);
    const baseStatus = derived.status === 'OVERDUE' ? (sum > 0 ? 'PARTIALLY_PAID' : 'SENT') : derived.status;
    await tx.invoice.update({ where: { id: data.invoiceId }, data: { status: baseStatus } });

    return created;
  });

  res.status(201).json({ payment });
}

export async function deletePayment(req, res) {
  const id = Number(req.params.id);
  const existing = await prisma.payment.findFirst({ where: { id, userId: req.user.id } });
  if (!existing) throw new HttpError(404, 'Payment not found');

  await prisma.$transaction(async (tx) => {
    await tx.payment.delete({ where: { id } });
    const inv = await tx.invoice.findUnique({ where: { id: existing.invoiceId }, include: { payments: true } });
    if (inv && inv.status !== 'DRAFT') {
      const sum = inv.payments.reduce((s, p) => s + Number(p.amount), 0);
      const derived = deriveInvoiceStatus({ ...inv, status: 'SENT' }, sum);
      const baseStatus = derived.status === 'OVERDUE' ? (sum > 0 ? 'PARTIALLY_PAID' : 'SENT') : derived.status;
      await tx.invoice.update({ where: { id: inv.id }, data: { status: baseStatus } });
    }
  });

  res.json({ success: true });
}
