import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate, statusLabel, statusClass } from '../utils/format';

function StatCard({ label, value, accent, sub }) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-[var(--text-muted)]">{label}</p>
          <p className="text-2xl font-bold text-[var(--text)] mt-2">{value}</p>
          {sub && <p className="text-xs text-[var(--text-muted)] mt-1">{sub}</p>}
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${accent}`}>
          <span className="text-lg font-bold">₹</span>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({ currencySymbol: '₹' });

  useEffect(() => {
    const load = async () => {
      try {
        const [dashRes, settingsRes] = await Promise.all([
          api.get('/dashboard'),
          api.get('/settings'),
        ]);
        setData(dashRes.data);
        setSettings(settingsRes.data.settings);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-10 h-10 border-4 border-brand-100 border-t-brand-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!data) return null;

  const sym = settings.currencySymbol || '₹';
  const { stats, monthlyRevenue, recentInvoices, recentPayments, overdueInvoices } = data;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--text)]">
          Welcome back, {user?.name?.trim().split(/\s+/)[0] || 'there'}!
        </h2>
        <p className="text-[var(--text-muted)] mt-1">Here's what's happening with your business.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Invoiced"
          value={formatCurrency(stats.totalInvoiced, sym)}
          accent="bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
          sub="All non-draft invoices"
        />
        <StatCard
          label="Total Received"
          value={formatCurrency(stats.totalReceived, sym)}
          accent="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
          sub="Payments collected"
        />
        <StatCard
          label="Pending Amount"
          value={formatCurrency(stats.pendingAmount, sym)}
          accent="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
          sub="Outstanding balance"
        />
        <StatCard
          label="Overdue Amount"
          value={formatCurrency(stats.overdueAmount, sym)}
          accent="bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"
          sub="Past due date"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-[var(--text)]">Monthly Revenue</h2>
              <p className="text-sm text-[var(--text-muted)]">Payments received in the last 12 months</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyRevenue} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={60} />
                <Tooltip
                  cursor={{ fill: 'rgba(47,143,255,0.06)' }}
                  contentStyle={{ borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
                  formatter={(value) => [formatCurrency(value, sym), 'Revenue']}
                />
                <Bar dataKey="revenue" fill="#2f8fff" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-[var(--text)]">Overdue Invoices</h2>
            <span className="badge bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
              {overdueInvoices.length}
            </span>
          </div>
          {overdueInvoices.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[var(--text-muted)]">No overdue invoices. Nice work!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {overdueInvoices.map((inv) => (
                <Link
                  key={inv.id}
                  to={`/invoices/${inv.id}`}
                  className="block p-3 rounded-xl border border-[var(--border)] hover:bg-[var(--surface-muted)] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-[var(--text)]">{inv.invoiceNumber}</p>
                    <p className="text-sm font-semibold text-rose-600">{formatCurrency(inv.balanceDue, sym)}</p>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {inv.client?.name} · Due {formatDate(inv.dueDate)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card">
          <div className="p-5 border-b border-[var(--border)] flex items-center justify-between">
            <h2 className="font-semibold text-[var(--text)]">Recent Invoices</h2>
            <Link to="/invoices" className="text-sm text-brand-600 hover:text-brand-700 font-medium">View all</Link>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Client</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentInvoices.length === 0 ? (
                  <tr><td colSpan="4" className="text-center py-8 text-[var(--text-muted)]">No invoices yet</td></tr>
                ) : (
                  recentInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[var(--surface-muted)]">
                      <td>
                        <Link to={`/invoices/${inv.id}`} className="font-medium text-brand-600 hover:text-brand-700">
                          {inv.invoiceNumber}
                        </Link>
                        <p className="text-xs text-[var(--text-muted)]">{formatDate(inv.issueDate)}</p>
                      </td>
                      <td className="text-[var(--text)]">{inv.client?.name}</td>
                      <td className="font-medium text-[var(--text)]">{formatCurrency(inv.total, sym)}</td>
                      <td>
                        <span className={`badge ${statusClass(inv.computedStatus)}`}>{statusLabel(inv.computedStatus)}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="p-5 border-b border-[var(--border)] flex items-center justify-between">
            <h2 className="font-semibold text-[var(--text)]">Recent Payments</h2>
            <Link to="/payments" className="text-sm text-brand-600 hover:text-brand-700 font-medium">View all</Link>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Invoice</th>
                  <th>Method</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentPayments.length === 0 ? (
                  <tr><td colSpan="4" className="text-center py-8 text-[var(--text-muted)]">No payments yet</td></tr>
                ) : (
                  recentPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-[var(--surface-muted)]">
                      <td className="text-[var(--text)]">{formatDate(p.date)}</td>
                      <td>
                        <p className="font-medium text-[var(--text)]">{p.invoice?.invoiceNumber}</p>
                        <p className="text-xs text-[var(--text-muted)]">{p.invoice?.client?.name}</p>
                      </td>
                      <td className="text-[var(--text-muted)]">{p.method}</td>
                      <td className="font-medium text-emerald-600">{formatCurrency(p.amount, sym)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
