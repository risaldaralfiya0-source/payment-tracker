import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { formatCurrency } from '../utils/format';

async function downloadFile(path, filename) {
  const res = await api.get(path, { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export default function Reports() {
  const [stats, setStats] = useState(null);
  const [settings, setSettings] = useState({ currencySymbol: '₹' });
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const [dashRes, setRes] = await Promise.all([api.get('/dashboard'), api.get('/settings')]);
        setStats(dashRes.data.stats);
        setSettings(setRes.data.settings);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load reports');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const sym = settings.currencySymbol || '₹';

  const handleDownload = async (type) => {
    setDownloading(type);
    try {
      if (type === 'invoices') {
        await downloadFile('/reports/invoices.csv', 'invoices.csv');
      } else {
        await downloadFile('/reports/payments.csv', 'payments.csv');
      }
      toast.success('Export downloaded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to export CSV');
    } finally {
      setDownloading('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[var(--text-muted)]">Export your data and review a quick business summary.</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-10 h-10 border-4 border-brand-100 border-t-brand-600 rounded-full animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="card p-5">
              <p className="text-sm text-[var(--text-muted)]">Total Invoiced</p>
              <p className="text-2xl font-bold text-[var(--text)] mt-2">{formatCurrency(stats?.totalInvoiced || 0, sym)}</p>
            </div>
            <div className="card p-5">
              <p className="text-sm text-[var(--text-muted)]">Total Received</p>
              <p className="text-2xl font-bold text-emerald-600 mt-2">{formatCurrency(stats?.totalReceived || 0, sym)}</p>
            </div>
            <div className="card p-5">
              <p className="text-sm text-[var(--text-muted)]">Pending Amount</p>
              <p className="text-2xl font-bold text-amber-600 mt-2">{formatCurrency(stats?.pendingAmount || 0, sym)}</p>
            </div>
            <div className="card p-5">
              <p className="text-sm text-[var(--text-muted)]">Overdue Amount</p>
              <p className="text-2xl font-bold text-rose-600 mt-2">{formatCurrency(stats?.overdueAmount || 0, sym)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="card p-6">
              <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 flex items-center justify-center mb-4">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6M7 3.75h7.19c.45 0 .88.18 1.2.5l2.36 2.36c.32.32.5.75.5 1.2v12.44c0 .69-.56 1.25-1.25 1.25H7A2.25 2.25 0 014.75 19.25V6A2.25 2.25 0 017 3.75z" />
                </svg>
              </div>
              <h2 className="text-lg font-semibold text-[var(--text)]">Invoices Report</h2>
              <p className="text-sm text-[var(--text-muted)] mt-2">
                Export all invoices including client, dates, status, totals, and balances as a CSV file.
              </p>
              <button onClick={() => handleDownload('invoices')} className="btn-primary mt-5" disabled={downloading === 'invoices'}>
                {downloading === 'invoices' ? 'Exporting...' : 'Export Invoices CSV'}
              </button>
            </div>

            <div className="card p-6">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 flex items-center justify-center mb-4">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.75 7.5A2.75 2.75 0 015.5 4.75h13a2.75 2.75 0 012.75 2.75v9a2.75 2.75 0 01-2.75 2.75h-13a2.75 2.75 0 01-2.75-2.75v-9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.75 9.75h18.5M7 15h3" />
                </svg>
              </div>
              <h2 className="text-lg font-semibold text-[var(--text)]">Payments Report</h2>
              <p className="text-sm text-[var(--text-muted)] mt-2">
                Export all recorded payments including date, invoice, client, method, and amount as a CSV file.
              </p>
              <button onClick={() => handleDownload('payments')} className="btn-primary mt-5" disabled={downloading === 'payments'}>
                {downloading === 'payments' ? 'Exporting...' : 'Export Payments CSV'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
