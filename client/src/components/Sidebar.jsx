import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { IconDashboard, IconInvoice, IconUsers, IconPayment, IconReport, IconSettings, IconLogout, IconX } from './Icons';

const navItems = [
  { to: '/', label: 'Dashboard', icon: IconDashboard },
  { to: '/invoices', label: 'Invoices', icon: IconInvoice },
  { to: '/clients', label: 'Clients', icon: IconUsers },
  { to: '/payments', label: 'Payments', icon: IconPayment },
  { to: '/reports', label: 'Reports', icon: IconReport },
  { to: '/settings', label: 'Settings', icon: IconSettings },
];

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();

  return (
    <>
      {/* Mobile overlay */}
      <div
        className={`fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm transition-opacity lg:hidden ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[var(--surface)] border-r border-[var(--border)] flex flex-col transition-transform duration-200 lg:translate-x-0 lg:static lg:z-auto ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="h-16 px-6 flex items-center justify-between border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
              IF
            </div>
            <div>
              <p className="font-bold text-[var(--text)] leading-tight">InvoiceFlow</p>
              <p className="text-[11px] text-[var(--text-muted)] -mt-0.5">Payment tracker</p>
            </div>
          </div>
          <button onClick={onClose} className="lg:hidden p-2 -mr-2 text-[var(--text-muted)] hover:text-[var(--text)]">
            <IconX className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-600/15 dark:text-brand-300'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[var(--border)]">
          <div className="flex items-center gap-3 px-2 mb-3">
            <div className="w-9 h-9 rounded-full bg-brand-100 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 flex items-center justify-center font-semibold text-sm">
              {(user?.name || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--text)] truncate">{user?.name}</p>
              <p className="text-xs text-[var(--text-muted)] truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/20 dark:hover:text-rose-400 transition-colors"
          >
            <IconLogout className="w-5 h-5" />
            Log out
          </button>
        </div>
      </aside>
    </>
  );
}
