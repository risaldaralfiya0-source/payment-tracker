import { z } from 'zod';
import prisma from '../config/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { computeInvoiceTotals, decorateInvoice, deriveInvoiceStatus, round2 } from '../utils/invoice.js';

const itemSchema = z.object({
  description: z.string().min(1, 'Item description is required'),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  rate: z.coerce.number().min(0, 'Rate cannot be negative'),
  taxPercent: z.coerce.number().min(0).max(100).default(0),
});

const invoiceSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  issueDate: z.string().min(1, 'Issue date is required'),
  dueDate: z.string().min(1, 'Due date is required'),
  status: z.enum(['DRAFT', 'SENT']).default('DRAFT'),
  discount: z.coerce.number().min(0).default(0),
  notes: z.string().optional().nullable(),
  items: z.array(itemSchema).min(1, 'At least one line item is required'),
});

function parseDate(value, field) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `Invalid ${field}`);
  return d;
}

async function getOrCreateSettings(userId, tx = prisma) {
  let settings = await tx.setting.findUnique({ where: { userId } });
  if (!settings) {
    settings = await tx.setting.create({
      data: { userId, businessName: 'My Business', currency: 'INR', currencySymbol: '₹', defaultTaxPercent: 0, invoicePrefix: 'INV-', nextInvoiceNumber: 1 },
    });
  }
  return settings;
}

async function generateInvoiceNumber(userId, tx) {
  const settings = await getOrCreateSettings(userId, tx);
  const number = `${settings.invoicePrefix}${String(settings.nextInvoiceNumber).padStart(4, '0')}`;
  await tx.setting.update({
    where: { userId },
    data: { nextInvoiceNumber: settings.nextInvoiceNumber + 1 },
  });
  return number;
}

async function syncInvoiceStatus(invoiceId, tx = prisma) {
  const invoice = await tx.invoice.findUnique({
    where: { id: invoiceId },
    include: { payments: true },
  });
  if (!invoice) return null;
  if (invoice.status === 'DRAFT') return invoice;

  const sum = invoice.payments.reduce((s, p) => s + Number(p.amount), 0);
  const derived = deriveInvoiceStatus({ ...invoice, status: 'SENT' }, sum);
  // Persist base status (SENT/PARTIALLY_PAID/PAID). OVERDUE is computed on read.
  const baseStatus = derived.status === 'OVERDUE' ? (derived.amountPaid > 0 ? 'PARTIALLY_PAID' : 'SENT') : derived.status;
  if (baseStatus !== invoice.status) {
    return tx.invoice.update({ where: { id: invoiceId }, data: { status: baseStatus }, include: { payments: true } });
  }
  return invoice;
}

export async function listInvoices(req, res) {
  const {
    q = '',
    status = '',
    clientId = '',
    from = '',
    to = '',
    sort = 'issueDate_desc',
    page = '1',
    limit = '10',
  } = req.query;

  const where = { userId: req.user.id };

  if (clientId) where.clientId = Number(clientId);
  if (from || to) {
    where.issueDate = {};
    if (from) where.issueDate.gte = parseDate(from, 'from date');
    if (to) {
      const toDate = parseDate(to, 'to date');
      toDate.setHours(23, 59, 59, 999);
      where.issueDate.lte = toDate;
    }
  }

  const search = String(q).trim();
  if (search) {
    where.OR = [
      { invoiceNumber: { contains: search } },
      { client: { name: { contains: search } } },
      { notes: { contains: search } },
    ];
  }

  // Fetch all matching (except pagination) so we can apply computed-status filtering accurately.
  const invoicesRaw = await prisma.invoice.findMany({
    where,
    include: {
      client: true,
      items: true,
      payments: true,
    },
  });

  let invoices = invoicesRaw.map(decorateInvoice);

  if (status) {
    invoices = invoices.filter((inv) => inv.computedStatus === String(status).toUpperCase());
  }

  const sortMap = {
    issueDate_desc: (a, b) => new Date(b.issueDate) - new Date(a.issueDate),
    issueDate_asc: (a, b) => new Date(a.issueDate) - new Date(b.issueDate),
    dueDate_asc: (a, b) => new Date(a.dueDate) - new Date(b.dueDate),
    dueDate_desc: (a, b) => new Date(b.dueDate) - new Date(a.dueDate),
    total_desc: (a, b) => b.total - a.total,
    total_asc: (a, b) => a.total - b.total,
  };
  invoices.sort(sortMap[sort] || sortMap.issueDate_desc);

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const totalItems = invoices.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / limitNum));
  const start = (pageNum - 1) * limitNum;
  const paged = invoices.slice(start, start + limitNum);

  res.json({
    invoices: paged,
    pagination: { page: pageNum, limit: limitNum, totalItems, totalPages },
  });
}

export async function getInvoice(req, res) {
  const id = Number(req.params.id);
  const invoice = await prisma.invoice.findFirst({
    where: { id, userId: req.user.id },
    include: { client: true, items: true, payments: { orderBy: { date: 'desc' } } },
  });
  if (!invoice) throw new HttpError(404, 'Invoice not found');
  res.json({ invoice: decorateInvoice(invoice) });
}

export async function createInvoice(req, res) {
  const data = invoiceSchema.parse(req.body);

  const client = await prisma.client.findFirst({ where: { id: data.clientId, userId: req.user.id } });
  if (!client) throw new HttpError(400, 'Selected client not found');

  const issueDate = parseDate(data.issueDate, 'issue date');
  const dueDate = parseDate(data.dueDate, 'due date');
  const totals = computeInvoiceTotals(data.items, data.discount);

  const invoice = await prisma.$transaction(async (tx) => {
    const invoiceNumber = await generateInvoiceNumber(req.user.id, tx);
    return tx.invoice.create({
      data: {
        userId: req.user.id,
        clientId: data.clientId,
        invoiceNumber,
        issueDate,
        dueDate,
        status: data.status,
        subtotal: totals.subtotal,
        taxTotal: totals.taxTotal,
        discount: totals.discount,
        total: totals.total,
        notes: data.notes?.trim() || null,
        items: { create: totals.items },
      },
      include: { client: true, items: true, payments: true },
    });
  });

  res.status(201).json({ invoice: decorateInvoice(invoice) });
}

export async function updateInvoice(req, res) {
  const id = Number(req.params.id);
  const existing = await prisma.invoice.findFirst({
    where: { id, userId: req.user.id },
    include: { payments: true },
  });
  if (!existing) throw new HttpError(404, 'Invoice not found');

  const data = invoiceSchema.parse(req.body);
  const client = await prisma.client.findFirst({ where: { id: data.clientId, userId: req.user.id } });
  if (!client) throw new HttpError(400, 'Selected client not found');

  const issueDate = parseDate(data.issueDate, 'issue date');
  const dueDate = parseDate(data.dueDate, 'due date');
  const totals = computeInvoiceTotals(data.items, data.discount);

  // Determine status: preserve payment-derived status unless user sets DRAFT/SENT explicitly.
  const paidSum = existing.payments.reduce((s, p) => s + Number(p.amount), 0);
  let nextStatus = data.status;
  if (data.status !== 'DRAFT') {
    const derived = deriveInvoiceStatus({ ...existing, status: 'SENT', total: totals.total }, paidSum);
    nextStatus = derived.status === 'OVERDUE' ? (paidSum > 0 ? 'PARTIALLY_PAID' : 'SENT') : derived.status;
    // If user explicitly chose SENT but it's actually paid/partial, keep derived.
    if (data.status === 'SENT' && (derived.status === 'PAID' || derived.status === 'PARTIALLY_PAID' || derived.status === 'OVERDUE')) {
      nextStatus = derived.status === 'OVERDUE' ? (paidSum > 0 ? 'PARTIALLY_PAID' : 'SENT') : derived.status;
    }
  } else {
    // Moving to draft clears nothing but payments may exist; keep draft.
    nextStatus = 'DRAFT';
  }

  const invoice = await prisma.$transaction(async (tx) => {
    await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
    return tx.invoice.update({
      where: { id },
      data: {
        clientId: data.clientId,
        issueDate,
        dueDate,
        status: nextStatus,
        subtotal: totals.subtotal,
        taxTotal: totals.taxTotal,
        discount: totals.discount,
        total: totals.total,
        notes: data.notes?.trim() || null,
        items: { create: totals.items },
      },
      include: { client: true, items: true, payments: { orderBy: { date: 'desc' } } },
    });
  });

  res.json({ invoice: decorateInvoice(invoice) });
}

export async function deleteInvoice(req, res) {
  const id = Number(req.params.id);
  const existing = await prisma.invoice.findFirst({ where: { id, userId: req.user.id } });
  if (!existing) throw new HttpError(404, 'Invoice not found');
  await prisma.invoice.delete({ where: { id } });
  res.json({ success: true });
}

export async function duplicateInvoice(req, res) {
  const id = Number(req.params.id);
  const existing = await prisma.invoice.findFirst({
    where: { id, userId: req.user.id },
    include: { items: true },
  });
  if (!existing) throw new HttpError(404, 'Invoice not found');

  const today = new Date();
  const due = new Date();
  due.setDate(today.getDate() + 14);

  const invoice = await prisma.$transaction(async (tx) => {
    const invoiceNumber = await generateInvoiceNumber(req.user.id, tx);
    return tx.invoice.create({
      data: {
        userId: req.user.id,
        clientId: existing.clientId,
        invoiceNumber,
        issueDate: today,
        dueDate: due,
        status: 'DRAFT',
        subtotal: existing.subtotal,
        taxTotal: existing.taxTotal,
        discount: existing.discount,
        total: existing.total,
        notes: existing.notes,
        items: {
          create: existing.items.map((it) => ({
            description: it.description,
            quantity: it.quantity,
            rate: it.rate,
            taxPercent: it.taxPercent,
            amount: it.amount,
          })),
        },
      },
      include: { client: true, items: true, payments: true },
    });
  });

  res.status(201).json({ invoice: decorateInvoice(invoice) });
}

export async function markInvoiceSent(req, res) {
  const id = Number(req.params.id);
  const existing = await prisma.invoice.findFirst({ where: { id, userId: req.user.id }, include: { payments: true } });
  if (!existing) throw new HttpError(404, 'Invoice not found');

  const paidSum = existing.payments.reduce((s, p) => s + Number(p.amount), 0);
  const derived = deriveInvoiceStatus({ ...existing, status: 'SENT' }, paidSum);
  const baseStatus = derived.status === 'OVERDUE' ? (paidSum > 0 ? 'PARTIALLY_PAID' : 'SENT') : derived.status;

  const invoice = await prisma.invoice.update({
    where: { id },
    data: { status: baseStatus },
    include: { client: true, items: true, payments: { orderBy: { date: 'desc' } } },
  });
  res.json({ invoice: decorateInvoice(invoice) });
}
