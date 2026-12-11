import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/client';
import ConfirmDialog from '../components/ConfirmDialog';
import { IconPlus, IconSearch } from '../components/Icons';
import { formatCurrency, formatDate, statusLabel, statusClass } from '../utils/format';

export default function Invoices() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [settings, setSettings] = useState({ currencySymbol: '₹' });
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, totalItems: 0 });
  const [filters, setFilters] = useState({
    q: '',
    status: '',
    clientId: '',
    from: '',
    to: '',
    sort: 'issueDate_desc',
    page: 1,
    limit: 10,
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadClients = async () => {
    try {
      const res = await api.get('/clients');
      setClients(res.data.clients);
    } catch {
      // non-blocking
    }
  };

  const loadSettings = async () => {
    try {
      const res = await api.get('/settings');
      setSettings(res.data.settings);
    } catch {
      // ignore
    }
  };

  const loadInvoices = async () => {
    setLoading(true);
    try {
      const params = { ...filters };
      Object.keys(params).forEach((k) => { if (!params[k]) delete params[k]; });
      const res = await api.get('/invoices', { params });
      setInvoices(res.data.invoices);
      setPagination(res.data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load invoices');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadClients(); loadSettings(); }, []);
  useEffect(() => { loadInvoices(); /* eslint-disable-next-line */ }, [filters.status, filters.clientId, filters.from, filters.to, filters.sort, filters.page, filters.limit]);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => ({ ...f, page: 1 }));
      loadInvoices();
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.q]);

  const updateFilter = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value, page: key === 'page' ? value : 1 }));
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/invoices/${deleteTarget.id}`);
      toast.success('Invoice deleted');
      setDeleteTarget(null);
      loadInvoices();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete invoice');
    } finally {
      setDeleting(false);
    }
  };

  const handleDuplicate = async (inv) => {
    try {
      const res = await api.post(`/invoices/${inv.id}/duplicate`);
      toast.success('Invoice duplicated');
      navigate(`/invoices/${res.data.invoice.id}/edit`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to duplicate invoice');
    }
  };

  const sym = settings.currencySymbol || '₹';

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-[var(--text-muted)]">Create, manage, and track all your invoices.</p>
        <Link to="/invoices/new" className="btn-primary self-start">
          <IconPlus className="w-4 h-4" /> New Invoice
        </Link>
      </div>

      <div className="card">
        <div className="p-4 border-b border-[var(--border)] space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            <div className="relative xl:col-span-2">
              <IconSearch className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                className="input pl-9"
                placeholder="Search invoice # or client..."
                value={filters.q}
                onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              />
            </div>
            <select className="input" value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
              <option value="">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="SENT">Sent</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Paid</option>
              <option value="OVERDUE">Overdue</option>
            </select>
            <select className="input" value={filters.clientId} onChange={(e) => updateFilter('clientId', e.target.value)}>
              <option value="">All clients</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select className="input" value={filters.sort} onChange={(e) => updateFilter('sort', e.target.value)}>
              <option value="issueDate_desc">Newest first</option>
              <option value="issueDate_asc">Oldest first</option>
              <option value="dueDate_asc">Due date (soonest)</option>
              <option value="dueDate_desc">Due date (latest)</option>
              <option value="total_desc">Amount (high to low)</option>
              <option value="total_asc">Amount (low to high)</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-[var(--text-muted)] mb-1 block">From date</label>
              <input type="date" className="input" value={filters.from} onChange={(e) => updateFilter('from', e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-[var(--text-muted)] mb-1 block">To date</label>
              <input type="date" className="input" value={filters.to} onChange={(e) => updateFilter('to', e.target.value)} />
            </div>
            <div className="flex items-end">
              <button
                onClick={() => setFilters({ q: '', status: '', clientId: '', from: '', to: '', sort: 'issueDate_desc', page: 1, limit: 10 })}
                className="btn-secondary w-full"
              >
                Clear filters
              </button>
            </div>
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Client</th>
                <th>Issue Date</th>
                <th>Due Date</th>
                <th>Total</th>
                <th>Balance</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="8" className="text-center py-10 text-[var(--text-muted)]">Loading invoices...</td></tr>
              ) : invoices.length === 0 ? (
                <tr><td colSpan="8" className="text-center py-10 text-[var(--text-muted)]">No invoices found.</td></tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[var(--surface-muted)]">
                    <td>
                      <Link to={`/invoices/${inv.id}`} className="font-medium text-brand-600 hover:text-brand-700">
                        {inv.invoiceNumber}
                      </Link>
                    </td>
                    <td className="text-[var(--text)]">{inv.client?.name}</td>
                    <td className="text-[var(--text-muted)]">{formatDate(inv.issueDate)}</td>
                    <td className="text-[var(--text-muted)]">{formatDate(inv.dueDate)}</td>
                    <td className="font-medium text-[var(--text)]">{formatCurrency(inv.total, sym)}</td>
                    <td className={inv.balanceDue > 0 ? 'text-amber-600 font-medium' : 'text-[var(--text-muted)]'}>
                      {formatCurrency(inv.balanceDue, sym)}
                    </td>
                    <td><span className={`badge ${statusClass(inv.computedStatus)}`}>{statusLabel(inv.computedStatus)}</span></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => navigate(`/invoices/${inv.id}`)} className="px-2.5 py-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-muted)] rounded-lg">View</button>
                        <button onClick={() => navigate(`/invoices/${inv.id}/edit`)} className="px-2.5 py-1.5 text-sm text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 rounded-lg">Edit</button>
                        <button onClick={() => handleDuplicate(inv)} className="px-2.5 py-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-muted)] rounded-lg">Duplicate</button>
                        <button onClick={() => setDeleteTarget(inv)} className="px-2.5 py-1.5 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="p-4 border-t border-[var(--border)] flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-sm text-[var(--text-muted)]">
            Showing {invoices.length} of {pagination.totalItems} invoices
          </p>
          <div className="flex items-center gap-2">
            <button
              className="btn-secondary py-2"
              disabled={pagination.page <= 1}
              onClick={() => updateFilter('page', pagination.page - 1)}
            >
              Previous
            </button>
            <span className="text-sm text-[var(--text-muted)] px-2">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              className="btn-secondary py-2"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => updateFilter('page', pagination.page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete invoice"
        message={`Delete invoice "${deleteTarget?.invoiceNumber}"? This will also remove its payments. This action cannot be undone.`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  );
}
