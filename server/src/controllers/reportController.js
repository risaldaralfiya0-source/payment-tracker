import prisma from '../config/prisma.js';
import { decorateInvoice, round2 } from '../utils/invoice.js';

function toCsv(rows, headers) {
  const escape = (val) => {
    const s = val === null || val === undefined ? '' : String(val);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [headers.map((h) => escape(h.label)).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escape(h.value(row))).join(','));
  }
  return lines.join('\n');
}

export async function exportInvoicesCsv(req, res) {
  const invoicesRaw = await prisma.invoice.findMany({
    where: { userId: req.user.id },
    include: { client: true, payments: true },
    orderBy: { issueDate: 'desc' },
  });
  const invoices = invoicesRaw.map(decorateInvoice);

  const csv = toCsv(invoices, [
    { label: 'Invoice Number', value: (r) => r.invoiceNumber },
    { label: 'Client', value: (r) => r.client?.name || '' },
    { label: 'Issue Date', value: (r) => new Date(r.issueDate).toISOString().slice(0, 10) },
    { label: 'Due Date', value: (r) => new Date(r.dueDate).toISOString().slice(0, 10) },
    { label: 'Status', value: (r) => r.computedStatus },
    { label: 'Subtotal', value: (r) => r.subtotal.toFixed(2) },
    { label: 'Tax', value: (r) => r.taxTotal.toFixed(2) },
    { label: 'Discount', value: (r) => r.discount.toFixed(2) },
    { label: 'Total', value: (r) => r.total.toFixed(2) },
    { label: 'Amount Paid', value: (r) => round2(r.amountPaid).toFixed(2) },
    { label: 'Balance Due', value: (r) => round2(r.balanceDue).toFixed(2) },
  ]);

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="invoices.csv"');
  res.send(csv);
}

export async function exportPaymentsCsv(req, res) {
  const payments = await prisma.payment.findMany({
    where: { userId: req.user.id },
    include: { invoice: { include: { client: true } } },
    orderBy: { date: 'desc' },
  });

  const csv = toCsv(payments, [
    { label: 'Date', value: (r) => new Date(r.date).toISOString().slice(0, 10) },
    { label: 'Invoice Number', value: (r) => r.invoice?.invoiceNumber || '' },
    { label: 'Client', value: (r) => r.invoice?.client?.name || '' },
    { label: 'Method', value: (r) => r.method },
    { label: 'Amount', value: (r) => Number(r.amount).toFixed(2) },
    { label: 'Notes', value: (r) => r.notes || '' },
  ]);

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="payments.csv"');
  res.send(csv);
}
