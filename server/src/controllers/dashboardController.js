import prisma from '../config/prisma.js';
import { decorateInvoice, round2 } from '../utils/invoice.js';

export async function getDashboard(req, res) {
  const userId = req.user.id;

  const [invoicesRaw, payments, recentPayments] = await Promise.all([
    prisma.invoice.findMany({
      where: { userId },
      include: { client: true, items: true, payments: true },
      orderBy: { issueDate: 'desc' },
    }),
    prisma.payment.findMany({ where: { userId } }),
    prisma.payment.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: 5,
      include: { invoice: { include: { client: true } } },
    }),
  ]);

  const invoices = invoicesRaw.map(decorateInvoice);
  const nonDraft = invoices.filter((i) => i.status !== 'DRAFT');

  const totalInvoiced = round2(nonDraft.reduce((s, i) => s + Number(i.total), 0));
  const totalReceived = round2(payments.reduce((s, p) => s + Number(p.amount), 0));
  // Pending = sum of balance due for non-draft, non-paid invoices
  const pendingAmount = round2(
    invoices
      .filter((i) => i.computedStatus !== 'DRAFT' && i.computedStatus !== 'PAID')
      .reduce((s, i) => s + Number(i.balanceDue), 0)
  );
  const overdueInvoices = invoices.filter((i) => i.computedStatus === 'OVERDUE');
  const overdueAmount = round2(overdueInvoices.reduce((s, i) => s + Number(i.balanceDue), 0));

  // Monthly revenue (by payment date) for last 12 months
  const now = new Date();
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
    months.push({ key, label, revenue: 0 });
  }
  const monthMap = new Map(months.map((m) => [m.key, m]));
  for (const p of payments) {
    const d = new Date(p.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bucket = monthMap.get(key);
    if (bucket) bucket.revenue = round2(bucket.revenue + Number(p.amount));
  }

  const recentInvoices = invoices.slice(0, 5);

  res.json({
    stats: { totalInvoiced, totalReceived, pendingAmount, overdueAmount },
    monthlyRevenue: months,
    recentInvoices,
    recentPayments,
    overdueInvoices: overdueInvoices.slice(0, 5),
  });
}
