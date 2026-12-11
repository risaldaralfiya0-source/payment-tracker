import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';

export default function Settings() {
  const [form, setForm] = useState({
    businessName: '',
    logoUrl: '',
    address: '',
    currency: 'INR',
    currencySymbol: '₹',
    defaultTaxPercent: 0,
    invoicePrefix: 'INV-',
    nextInvoiceNumber: 1,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/settings');
        const s = res.data.settings;
        setForm({
          businessName: s.businessName || '',
          logoUrl: s.logoUrl || '',
          address: s.address || '',
          currency: s.currency || 'INR',
          currencySymbol: s.currencySymbol || '₹',
          defaultTaxPercent: s.defaultTaxPercent ?? 0,
          invoicePrefix: s.invoicePrefix || 'INV-',
          nextInvoiceNumber: s.nextInvoiceNumber || 1,
        });
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load settings');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.businessName.trim()) return toast.error('Business name is required');
    if (!form.invoicePrefix.trim()) return toast.error('Invoice prefix is required');
    setSaving(true);
    try {
      const res = await api.put('/settings', {
        ...form,
        defaultTaxPercent: Number(form.defaultTaxPercent) || 0,
        nextInvoiceNumber: Number(form.nextInvoiceNumber) || 1,
      });
      const s = res.data.settings;
      setForm({
        businessName: s.businessName || '',
        logoUrl: s.logoUrl || '',
        address: s.address || '',
        currency: s.currency || 'INR',
        currencySymbol: s.currencySymbol || '₹',
        defaultTaxPercent: s.defaultTaxPercent ?? 0,
        invoicePrefix: s.invoicePrefix || 'INV-',
        nextInvoiceNumber: s.nextInvoiceNumber || 1,
      });
      toast.success('Settings saved');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-10 h-10 border-4 border-brand-100 border-t-brand-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-[var(--text-muted)]">Configure your business details and invoice defaults.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="card p-5 sm:p-6">
          <h2 className="font-semibold text-[var(--text)] mb-4">Business Profile</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="label">Business Name *</label>
              <input className="input" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} placeholder="Your business name" />
            </div>
            <div className="md:col-span-2">
              <label className="label">Logo URL</label>
              <input className="input" value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://..." />
              <p className="text-xs text-[var(--text-muted)] mt-1">Optional. Use a publicly accessible image URL.</p>
            </div>
            <div className="md:col-span-2">
              <label className="label">Business Address</label>
              <textarea className="input min-h-[100px]" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street, city, state, PIN" />
            </div>
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <h2 className="font-semibold text-[var(--text)] mb-4">Invoice & Currency Settings</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label">Currency Code</label>
              <input className="input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} placeholder="INR" />
            </div>
            <div>
              <label className="label">Currency Symbol</label>
              <input className="input" value={form.currencySymbol} onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })} placeholder="₹" />
            </div>
            <div>
              <label className="label">Default Tax %</label>
              <input type="number" min="0" max="100" step="0.01" className="input" value={form.defaultTaxPercent} onChange={(e) => setForm({ ...form, defaultTaxPercent: e.target.value })} />
            </div>
            <div>
              <label className="label">Invoice Prefix</label>
              <input className="input" value={form.invoicePrefix} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })} placeholder="INV-" />
            </div>
            <div>
              <label className="label">Next Invoice Number</label>
              <input type="number" min="1" step="1" className="input" value={form.nextInvoiceNumber} onChange={(e) => setForm({ ...form, nextInvoiceNumber: e.target.value })} />
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Preview: {form.invoicePrefix}{String(Number(form.nextInvoiceNumber) || 1).padStart(4, '0')}
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
