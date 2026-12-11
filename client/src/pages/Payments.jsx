import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/client';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { IconPlus } from '../components/Icons';
import { formatCurrency, formatDate, methodLabel, toInputDate } from '../utils/format';

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [settings, setSettings] = useState({ currencySymbol: '₹' });
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ method: '', from: '', to: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    invoiceId: '',
    amount: '',
    date: toInputDate(new Date()),
    method: 'UPI',
    notes: '',
  });

  const sym = settings.currencySymbol || '₹';

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.method) params.method = filters.method;
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
      const [payRes, invRes, setRes] = await Promise.all([
        api.get('/payments', { params }),
        api.get('/invoices', { params: { limit: 100, sort: 'issueDate_desc' } }),
        api.get('/settings'),
      ]);
      setPayments(payRes.data.payments);
      setInvoices(invRes.data.invoices);
      setSettings(setRes.data.settings);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load payments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filters.method, filters.from, filters.to]);

  const payableInvoices = invoices.filter((inv) => inv.status !== 'DRAFT' && inv.balanceDue > 0);

  const onInvoiceChange = (invoiceId) => {
    const inv = invoices.find((i) => String(i.id) === String(invoiceId));
    setForm((f) => ({ ...f, invoiceId, amount: inv ? inv.balanceDue : f.amount }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.invoiceId) return toast.error('Please select an invoice');
    if (!form.amount || Number(form.amount) <= 0) return toast.error('Enter a valid amount');
    if (!form.date) return toast.error('Date is required');

    setSaving(true);
    try {
      await api.post('/payments', {
        invoiceId: Number(form.invoiceId),
        amount: Number(form.amount),
        date: form.date,
        method: form.method,
        notes: form.notes,
      });
      toast.success('Payment recorded');
      setModalOpen(false);
      setForm({ invoiceId: '', amount: '', date: toInputDate(new Date()), method: 'UPI', notes: '' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/payments/${deleteTarget.id}`);
      toast.success('Payment deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete payment');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-[var(--text-muted)]">Track all payments received from your clients.</p>
        <button onClick={() => setModalOpen(true)} className="btn-primary self-start">
          <IconPlus className="w-4 h-4" /> Record Payment
        </button>
      </div>

      <div className="card">
        <div className="p-4 border-b border-[var(--border)] grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select className="input" value={filters.method} onChange={(e) => setFilters({ ...filters, method: e.target.value })}>
            <option value="">All methods</option>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="BANK">Bank Transfer</option>
            <option value="CARD">Card</option>
          </select>
          <input type="date" className="input" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
          <input type="date" className="input" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
          <button className="btn-secondary" onClick={() => setFilters({ method: '', from: '', to: '' })}>Clear</button>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Invoice</th>
                <th>Client</th>
                <th>Method</th>
                <th>Notes</th>
                <th className="text-right">Amount</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="text-center py-10 text-[var(--text-muted)]">Loading payments...</td></tr>
              ) : payments.length === 0 ? (
                <tr><td colSpan="7" className="text-center py-10 text-[var(--text-muted)]">No payments found.</td></tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--surface-muted)]">
                    <td className="text-[var(--text)]">{formatDate(p.date)}</td>
                    <td>
                      <Link to={`/invoices/${p.invoice?.id}`} className="font-medium text-brand-600 hover:text-brand-700">
                        {p.invoice?.invoiceNumber}
                      </Link>
                    </td>
                    <td className="text-[var(--text-muted)]">{p.invoice?.client?.name || '-'}</td>
                    <td className="text-[var(--text-muted)]">{methodLabel(p.method)}</td>
                    <td className="text-[var(--text-muted)] max-w-xs truncate">{p.notes || '-'}</td>
                    <td className="text-right font-semibold text-emerald-600">{formatCurrency(p.amount, sym)}</td>
                    <td className="text-right">
                      <button onClick={() => setDeleteTarget(p)} className="px-2.5 py-1.5 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg">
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Payment">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label">Invoice *</label>
            <select className="input" value={form.invoiceId} onChange={(e) => onInvoiceChange(e.target.value)}>
              <option value="">Select an invoice</option>
              {payableInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} — {inv.client?.name} (Due: {formatCurrency(inv.balanceDue, sym)})
                </option>
              ))}
            </select>
            {payableInvoices.length === 0 && (
              <p className="text-xs text-[var(--text-muted)] mt-1">No unpaid sent invoices available.</p>
            )}
          </div>
          <div>
            <label className="label">Amount *</label>
            <input type="number" min="0.01" step="0.01" className="input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </div>
          <div>
            <label className="label">Date *</label>
            <input type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <div>
            <label className="label">Method *</label>
            <select className="input" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK">Bank Transfer</option>
              <option value="CARD">Card</option>
            </select>
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea className="input min-h-[80px]" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional note" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Payment'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete payment"
        message={`Delete this payment of ${formatCurrency(deleteTarget?.amount || 0, sym)}? The invoice balance will be updated.`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  );
}
