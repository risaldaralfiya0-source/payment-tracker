import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/client';
import { formatCurrency, toInputDate } from '../utils/format';

const emptyItem = (taxPercent = 0) => ({ description: '', quantity: 1, rate: 0, taxPercent });

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export default function InvoiceForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [clients, setClients] = useState([]);
  const [settings, setSettings] = useState({ currencySymbol: '₹', defaultTaxPercent: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const today = new Date();
  const dueDefault = new Date();
  dueDefault.setDate(today.getDate() + 14);

  const [form, setForm] = useState({
    clientId: '',
    issueDate: toInputDate(today),
    dueDate: toInputDate(dueDefault),
    status: 'DRAFT',
    discount: 0,
    notes: '',
    items: [emptyItem(0)],
  });

  useEffect(() => {
    const load = async () => {
      try {
        const [clientsRes, settingsRes] = await Promise.all([
          api.get('/clients'),
          api.get('/settings'),
        ]);
        setClients(clientsRes.data.clients);
        setSettings(settingsRes.data.settings);

        if (isEdit) {
          const invRes = await api.get(`/invoices/${id}`);
          const inv = invRes.data.invoice;
          setForm({
            clientId: String(inv.clientId),
            issueDate: toInputDate(inv.issueDate),
            dueDate: toInputDate(inv.dueDate),
            status: inv.status === 'DRAFT' ? 'DRAFT' : 'SENT',
            discount: inv.discount || 0,
            notes: inv.notes || '',
            items: inv.items.map((it) => ({
              description: it.description,
              quantity: it.quantity,
              rate: it.rate,
              taxPercent: it.taxPercent,
            })),
          });
        } else {
          setForm((f) => ({
            ...f,
            items: [emptyItem(Number(settingsRes.data.settings.defaultTaxPercent || 0))],
          }));
        }
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load form data');
        if (isEdit) navigate('/invoices');
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const totals = useMemo(() => {
    let subtotal = 0;
    let taxTotal = 0;
    form.items.forEach((it) => {
      const base = (Number(it.quantity) || 0) * (Number(it.rate) || 0);
      const tax = base * ((Number(it.taxPercent) || 0) / 100);
      subtotal += base;
      taxTotal += tax;
    });
    const discount = Number(form.discount) || 0;
    const total = Math.max(0, subtotal + taxTotal - discount);
    return { subtotal: round2(subtotal), taxTotal: round2(taxTotal), discount: round2(discount), total: round2(total) };
  }, [form.items, form.discount]);

  const updateItem = (index, field, value) => {
    setForm((f) => {
      const items = [...f.items];
      items[index] = { ...items[index], [field]: value };
      return { ...f, items };
    });
  };

  const addItem = () => {
    setForm((f) => ({ ...f, items: [...f.items, emptyItem(Number(settings.defaultTaxPercent || 0))] }));
  };

  const removeItem = (index) => {
    setForm((f) => {
      if (f.items.length === 1) return f;
      return { ...f, items: f.items.filter((_, i) => i !== index) };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.clientId) return toast.error('Please select a client');
    if (!form.issueDate || !form.dueDate) return toast.error('Issue date and due date are required');
    if (form.items.some((it) => !it.description.trim())) return toast.error('Each line item needs a description');
    if (form.items.some((it) => Number(it.quantity) <= 0)) return toast.error('Item quantity must be greater than 0');
    if (form.items.some((it) => Number(it.rate) < 0)) return toast.error('Item rate cannot be negative');

    const payload = {
      clientId: Number(form.clientId),
      issueDate: form.issueDate,
      dueDate: form.dueDate,
      status: form.status,
      discount: Number(form.discount) || 0,
      notes: form.notes,
      items: form.items.map((it) => ({
        description: it.description.trim(),
        quantity: Number(it.quantity),
        rate: Number(it.rate),
        taxPercent: Number(it.taxPercent) || 0,
      })),
    };

    setSaving(true);
    try {
      if (isEdit) {
        await api.put(`/invoices/${id}`, payload);
        toast.success('Invoice updated');
        navigate(`/invoices/${id}`);
      } else {
        const res = await api.post('/invoices', payload);
        toast.success('Invoice created');
        navigate(`/invoices/${res.data.invoice.id}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save invoice');
    } finally {
      setSaving(false);
    }
  };

  const sym = settings.currencySymbol || '₹';

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-10 h-10 border-4 border-brand-100 border-t-brand-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[var(--text-muted)]">
          {isEdit ? 'Update invoice details and line items.' : 'Fill in the details below to create a new invoice.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card p-5 sm:p-6">
          <h2 className="font-semibold text-[var(--text)] mb-4">Invoice details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label">Client *</label>
              <select className="input" value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
                <option value="">Select a client</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {clients.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">No clients yet. <button type="button" className="underline" onClick={() => navigate('/clients')}>Add a client</button> first.</p>
              )}
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="DRAFT">Draft</option>
                <option value="SENT">Sent</option>
              </select>
            </div>
            <div>
              <label className="label">Issue Date *</label>
              <input type="date" className="input" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
            </div>
            <div>
              <label className="label">Due Date *</label>
              <input type="date" className="input" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-semibold text-[var(--text)]">Line items</h2>
            <button type="button" onClick={addItem} className="btn-secondary py-2">
              + Add item
            </button>
          </div>

          <div className="space-y-4">
            {form.items.map((item, index) => {
              const base = (Number(item.quantity) || 0) * (Number(item.rate) || 0);
              const tax = base * ((Number(item.taxPercent) || 0) / 100);
              const lineTotal = base + tax;
              return (
                <div key={index} className="border border-[var(--border)] rounded-xl p-4 bg-[var(--surface-muted)]/30">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-5">
                      <label className="label">Description *</label>
                      <input
                        className="input"
                        placeholder="Item or service description"
                        value={item.description}
                        onChange={(e) => updateItem(index, 'description', e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="label">Qty</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input"
                        value={item.quantity}
                        onChange={(e) => updateItem(index, 'quantity', e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="label">Rate ({sym})</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input"
                        value={item.rate}
                        onChange={(e) => updateItem(index, 'rate', e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="label">Tax %</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        className="input"
                        value={item.taxPercent}
                        onChange={(e) => updateItem(index, 'taxPercent', e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-1 flex items-end">
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        className="w-full md:w-auto px-3 py-2.5 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl border border-transparent hover:border-rose-200 dark:hover:border-rose-900/40"
                        disabled={form.items.length === 1}
                        title="Remove item"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 text-sm text-[var(--text-muted)] text-right">
                    Line total: <span className="font-medium text-[var(--text)]">{formatCurrency(lineTotal, sym)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-5 sm:p-6">
            <h2 className="font-semibold text-[var(--text)] mb-4">Notes</h2>
            <textarea
              className="input min-h-[140px]"
              placeholder="Notes or payment instructions (optional)"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div className="card p-5 sm:p-6">
            <h2 className="font-semibold text-[var(--text)] mb-4">Summary</h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Subtotal</span>
                <span className="text-[var(--text)] font-medium">{formatCurrency(totals.subtotal, sym)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Tax</span>
                <span className="text-[var(--text)] font-medium">{formatCurrency(totals.taxTotal, sym)}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[var(--text-muted)]">Discount ({sym})</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="input max-w-[160px] text-right"
                  value={form.discount}
                  onChange={(e) => setForm({ ...form, discount: e.target.value })}
                />
              </div>
              <div className="border-t border-[var(--border)] pt-3 flex items-center justify-between">
                <span className="font-semibold text-[var(--text)]">Total</span>
                <span className="text-xl font-bold text-[var(--text)]">{formatCurrency(totals.total, sym)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
          <button type="button" onClick={() => navigate(isEdit ? `/invoices/${id}` : '/invoices')} className="btn-secondary w-full sm:w-auto">
            Cancel
          </button>
          <button type="submit" className="btn-primary w-full sm:w-auto" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Update Invoice' : 'Create Invoice'}
          </button>
        </div>
      </form>
    </div>
  );
}
