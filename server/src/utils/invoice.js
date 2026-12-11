export function computeInvoiceTotals(items, discount = 0) {
  let subtotal = 0;
  let taxTotal = 0;

  const normalizedItems = (items || []).map((item) => {
    const quantity = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    const taxPercent = Number(item.taxPercent) || 0;
    const base = quantity * rate;
    const tax = base * (taxPercent / 100);
    const amount = base + tax;
    subtotal += base;
    taxTotal += tax;
    return {
      description: String(item.description || '').trim(),
      quantity,
      rate,
      taxPercent,
      amount: round2(amount),
    };
  });

  subtotal = round2(subtotal);
  taxTotal = round2(taxTotal);
  const total = round2(Math.max(0, subtotal + taxTotal - Number(discount || 0)));
  return { items: normalizedItems, subtotal, taxTotal, discount: round2(Number(discount || 0)), total };
}

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function deriveInvoiceStatus(invoice, paymentsSum) {
  const total = Number(invoice.total) || 0;
  const paid = round2(paymentsSum);
  const balance = round2(Math.max(0, total - paid));

  if (invoice.status === 'DRAFT') {
    return { status: 'DRAFT', amountPaid: paid, balanceDue: balance, isOverdue: false };
  }

  let status;
  if (balance <= 0 && total > 0) {
    status = 'PAID';
  } else if (paid > 0 && balance > 0) {
    status = 'PARTIALLY_PAID';
  } else {
    status = 'SENT';
  }

  const due = new Date(invoice.dueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  const isOverdue = status !== 'PAID' && due < today;

  return { status: isOverdue ? 'OVERDUE' : status, amountPaid: paid, balanceDue: balance, isOverdue };
}

export function decorateInvoice(invoice) {
  const paymentsSum = (invoice.payments || []).reduce((s, p) => s + Number(p.amount || 0), 0);
  const derived = deriveInvoiceStatus(invoice, paymentsSum);
  return {
    ...invoice,
    amountPaid: derived.amountPaid,
    balanceDue: derived.balanceDue,
    computedStatus: derived.status,
    isOverdue: derived.isOverdue,
  };
}
