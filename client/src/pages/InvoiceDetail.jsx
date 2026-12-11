import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/client';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatCurrency, formatDate, statusLabel, statusClass, methodLabel, toInputDate } from '../utils/format';

export default function InvoiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const printRef = useRef(null);
  const [invoice, setInvoice] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payOpen, setPayOpen] = useState(false);
  const [paySaving, setPaySaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletePaymentTarget, setDeletePaymentTarget] = useState(null);

  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    date: toInputDate(new Date()),
    method: 'UPI',
    notes: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [invRes, setRes] = await Promise.all([
        api.get(`/invoices/${id}`),
        api.get('/settings'),
      ]);
      setInvoice(invRes.data.invoice);
      setSettings(setRes.data.settings);
      setPaymentForm((f) => ({ ...f, amount: invRes.data.invoice.balanceDue > 0 ? invRes.data.invoice.balanceDue : '' }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load invoice');
      navigate('/invoices');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const sym = settings?.currencySymbol || '₹';

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    const amount = Number(paymentForm.amount);
    if (!amount || amount <= 0) return toast.error('Enter a valid payment amount');
    if (amount > invoice.balanceDue + 0.01) return toast.error('Amount exceeds balance due');
    if (!paymentForm.date) return toast.error('Payment date is required');

    setPaySaving(true);
    try {
      await api.post('/payments', {
        invoiceId: invoice.id,
        amount,
        date: paymentForm.date,
        method: paymentForm.method,
        notes: paymentForm.notes,
      });
      toast.success('Payment recorded');
      setPayOpen(false);
      setPaymentForm({ amount: '', date: toInputDate(new Date()), method: 'UPI', notes: '' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment');
    } finally {
      setPaySaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/invoices/${id}`);
      toast.success('Invoice deleted');
      navigate('/invoices');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete invoice');
    } finally {
      setDeleting(false);
    }
  };

  const handleDuplicate = async () => {
    try {
      const res = await api.post(`/invoices/${id}/duplicate`);
      toast.success('Invoice duplicated');
      navigate(`/invoices/${res.data.invoice.id}/edit`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to duplicate invoice');
    }
  };

  const handleMarkSent = async () => {
    try {
      await api.post(`/invoices/${id}/mark-sent`);
      toast.success('Invoice marked as sent');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update invoice');
    }
  };

  const handleDeletePayment = async () => {
    if (!deletePaymentTarget) return;
    try {
      await api.delete(`/payments/${deletePaymentTarget.id}`);
      toast.success('Payment deleted');
      setDeletePaymentTarget(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete payment');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    const el = printRef.current;
    if (!el) return;
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const opt = {
        margin: 10,
        filename: `${invoice.invoiceNumber}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      };
      await html2pdf().set(opt).from(el).save();
    } catch (err) {
      console.error(err);
      toast.error('PDF download failed. You can use Print > Save as PDF instead.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-10 h-10 border-4 border-brand-100 border-t-brand-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!invoice) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 no-print">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-2xl font-bold text-[var(--text)]">{invoice.invoiceNumber}</h2>
            <span className={`badge ${statusClass(invoice.computedStatus)}`}>{statusLabel(invoice.computedStatus)}</span>
          </div>
          <p className="text-[var(--text-muted)] mt-1">
            Issued {formatDate(invoice.issueDate)} · Due {formatDate(invoice.dueDate)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {invoice.status === 'DRAFT' && (
            <button onClick={handleMarkSent} className="btn-secondary">Mark as Sent</button>
          )}
          {invoice.computedStatus !== 'PAID' && invoice.status !== 'DRAFT' && (
            <button onClick={() => { setPaymentForm((f) => ({ ...f, amount: invoice.balanceDue })); setPayOpen(true); }} className="btn-primary">
              Record Payment
            </button>
          )}
          <button onClick={handlePrint} className="btn-secondary">Print</button>
          <button onClick={handleDownloadPdf} className="btn-secondary">Download PDF</button>
          <Link to={`/invoices/${invoice.id}/edit`} className="btn-secondary">Edit</Link>
          <button onClick={handleDuplicate} className="btn-secondary">Duplicate</button>
          <button onClick={() => setDeleteOpen(true)} className="btn-danger">Delete</button>
        </div>
      </div>

      {/* Invoice document */}
      <div ref={printRef} className="card p-6 sm:p-8 print-area">
        <div className="flex flex-col sm:flex-row justify-between gap-6 border-b border-[var(--border)] pb-6">
          <div>
            {settings?.logoUrl ? (
              <img src={settings.logoUrl} alt="Logo" className="h-12 w-auto mb-3 object-contain" />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-brand-600 text-white flex items-center justify-center font-bold mb-3">
                {(settings?.businessName || 'B').charAt(0).toUpperCase()}
              </div>
            )}
            <h3 className="text-lg font-bold text-[var(--text)]">{settings?.businessName || 'My Business'}</h3>
            {settings?.address && <p className="text-sm text-[var(--text-muted)] mt-1 whitespace-pre-line max-w-sm">{settings.address}</p>}
          </div>
          <div className="sm:text-right">
            <p className="text-sm text-[var(--text-muted)] uppercase tracking-wide">Invoice</p>
            <p className="text-2xl font-bold text-[var(--text)] mt-1">{invoice.invoiceNumber}</p>
            <div className="mt-3 text-sm space-y-1">
              <p><span className="text-[var(--text-muted)]">Issue date:</span> <span className="text-[var(--text)] font-medium">{formatDate(invoice.issueDate)}</span></p>
              <p><span className="text-[var(--text-muted)]">Due date:</span> <span className="text-[var(--text)] font-medium">{formatDate(invoice.dueDate)}</span></p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-[var(--border)]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-2">Bill To</p>
            <p className="font-semibold text-[var(--text)]">{invoice.client?.name}</p>
            {invoice.client?.email && <p className="text-sm text-[var(--text-muted)]">{invoice.client.email}</p>}
            {invoice.client?.phone && <p className="text-sm text-[var(--text-muted)]">{invoice.client.phone}</p>}
            {invoice.client?.address && <p className="text-sm text-[var(--text-muted)] mt-1 whitespace-pre-line">{invoice.client.address}</p>}
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-2">Amount Due</p>
            <p className={`text-3xl font-bold ${invoice.balanceDue > 0 ? 'text-brand-600' : 'text-emerald-600'}`}>
              {formatCurrency(invoice.balanceDue, sym)}
            </p>
            <p className="text-sm text-[var(--text-muted)] mt-1">Total: {formatCurrency(invoice.total, sym)}</p>
          </div>
        </div>

        <div className="table-wrap mt-6">
          <table className="table">
            <thead>
              <tr>
                <th>Description</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Rate</th>
                <th className="text-right">Tax %</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="text-[var(--text)]">{item.description}</td>
                  <td className="text-right text-[var(--text-muted)]">{item.quantity}</td>
                  <td className="text-right text-[var(--text-muted)]">{formatCurrency(item.rate, sym)}</td>
                  <td className="text-right text-[var(--text-muted)]">{item.taxPercent}%</td>
                  <td className="text-right font-medium text-[var(--text)]">{formatCurrency(item.amount, sym)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end mt-6">
          <div className="w-full max-w-sm space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">Subtotal</span><span className="text-[var(--text)]">{formatCurrency(invoice.subtotal, sym)}</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">Tax</span><span className="text-[var(--text)]">{formatCurrency(invoice.taxTotal, sym)}</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">Discount</span><span className="text-[var(--text)]">- {formatCurrency(invoice.discount, sym)}</span></div>
            <div className="flex justify-between border-t border-[var(--border)] pt-2 font-semibold text-base">
              <span className="text-[var(--text)]">Total</span><span className="text-[var(--text)]">{formatCurrency(invoice.total, sym)}</span>
            </div>
            <div className="flex justify-between text-emerald-600">
              <span>Amount Paid</span><span>{formatCurrency(invoice.amountPaid, sym)}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span className="text-[var(--text)]">Balance Due</span>
              <span className={invoice.balanceDue > 0 ? 'text-amber-600' : 'text-emerald-600'}>{formatCurrency(invoice.balanceDue, sym)}</span>
            </div>
          </div>
        </div>

        {invoice.notes && (
          <div className="mt-8 pt-6 border-t border-[var(--border)]">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-2">Notes</p>
            <p className="text-sm text-[var(--text)] whitespace-pre-line">{invoice.notes}</p>
          </div>
        )}
      </div>

      {/* Payments */}
      <div className="card no-print">
        <div className="p-5 border-b border-[var(--border)] flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-[var(--text)]">Payment History</h3>
            <p className="text-sm text-[var(--text-muted)]">Payments recorded against this invoice.</p>
          </div>
          {invoice.status !== 'DRAFT' && invoice.balanceDue > 0 && (
            <button onClick={() => { setPaymentForm((f) => ({ ...f, amount: invoice.balanceDue })); setPayOpen(true); }} className="btn-primary py-2">
              + Record Payment
            </button>
          )}
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Method</th>
                <th>Notes</th>
                <th className="text-right">Amount</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {invoice.payments.length === 0 ? (
                <tr><td colSpan="5" className="text-center py-8 text-[var(--text-muted)]">No payments recorded yet.</td></tr>
              ) : (
                invoice.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="text-[var(--text)]">{formatDate(p.date)}</td>
                    <td className="text-[var(--text-muted)]">{methodLabel(p.method)}</td>
                    <td className="text-[var(--text-muted)]">{p.notes || '-'}</td>
                    <td className="text-right font-medium text-emerald-600">{formatCurrency(p.amount, sym)}</td>
                    <td className="text-right">
                      <button onClick={() => setDeletePaymentTarget(p)} className="px-2.5 py-1.5 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Record Payment">
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="p-3 rounded-xl bg-[var(--surface-muted)] text-sm">
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">Invoice</span><span className="font-medium text-[var(--text)]">{invoice.invoiceNumber}</span></div>
            <div className="flex justify-between mt-1"><span className="text-[var(--text-muted)]">Balance due</span><span className="font-semibold text-[var(--text)]">{formatCurrency(invoice.balanceDue, sym)}</span></div>
          </div>
          <div>
            <label className="label">Amount *</label>
            <input type="number" min="0.01" step="0.01" className="input" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} />
          </div>
          <div>
            <label className="label">Date *</label>
            <input type="date" className="input" value={paymentForm.date} onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })} />
          </div>
          <div>
            <label className="label">Method *</label>
            <select className="input" value={paymentForm.method} onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK">Bank Transfer</option>
              <option value="CARD">Card</option>
            </select>
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea className="input min-h-[80px]" value={paymentForm.notes} onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })} placeholder="Optional note" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setPayOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary" disabled={paySaving}>{paySaving ? 'Saving...' : 'Save Payment'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete invoice"
        message={`Delete invoice "${invoice.invoiceNumber}"? This will also remove its payments. This cannot be undone.`}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
      />

      <ConfirmDialog
        open={!!deletePaymentTarget}
        title="Delete payment"
        message={`Delete this payment of ${formatCurrency(deletePaymentTarget?.amount || 0, sym)}? The invoice balance will be updated.`}
        onClose={() => setDeletePaymentTarget(null)}
        onConfirm={handleDeletePayment}
        loading={false}
      />
    </div>
  );
}
