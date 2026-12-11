import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import { IconMenu, IconMoon, IconSun } from './Icons';
import { useTheme } from '../context/ThemeContext';

const titles = {
  '/': 'Dashboard',
  '/invoices': 'Invoices',
  '/invoices/new': 'Create Invoice',
  '/clients': 'Clients',
  '/payments': 'Payments',
  '/reports': 'Reports',
  '/settings': 'Settings',
};

function getTitle(pathname) {
  if (titles[pathname]) return titles[pathname];
  if (pathname.startsWith('/invoices/') && pathname.endsWith('/edit')) return 'Edit Invoice';
  if (pathname.startsWith('/invoices/')) return 'Invoice Details';
  return 'InvoiceFlow';
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const title = getTitle(location.pathname);

  return (
    <div className="min-h-screen bg-[var(--bg)] flex">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-[var(--surface)]/80 backdrop-blur border-b border-[var(--border)] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
              aria-label="Open menu"
            >
              <IconMenu />
            </button>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-[var(--text)] leading-tight">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2.5 rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] transition-colors"
              aria-label="Toggle theme"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 print-container">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
