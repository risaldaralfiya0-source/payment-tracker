import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getApiError } from '../utils/apiError';

export default function ResetPassword() {
  const { resetPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (form.password.length > 72) {
      setError('Password must be at most 72 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(token, form.password);
      setDone(true);
      toast.success('Password updated successfully.');
    } catch (err) {
      setError(getApiError(err, 'Could not reset your password. Please request a new link.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-brand-600 text-white flex items-center justify-center font-bold text-lg mx-auto mb-4 shadow-soft">
            IF
          </div>
          <h1 className="text-2xl font-bold text-[var(--text)]">Choose a new password</h1>
          <p className="text-[var(--text-muted)] mt-1">Your new password must be at least 6 characters.</p>
        </div>

        <div className="card p-6 sm:p-8">
          {!token ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                This password reset link is missing a token. Please request a new link.
              </div>
              <Link to="/forgot-password" className="btn-primary w-full">
                Request a new link
              </Link>
            </div>
          ) : done ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                Password reset successfully. You can now sign in with your new password.
              </div>
              <Link to="/login" className="btn-primary w-full">
                Sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <div>
                <label className="label" htmlFor="reset-password">New password</label>
                <input
                  id="reset-password"
                  type="password"
                  className="input"
                  placeholder="At least 6 characters"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  autoComplete="new-password"
                />
              </div>

              <div>
                <label className="label" htmlFor="reset-confirm">Confirm new password</label>
                <input
                  id="reset-confirm"
                  type="password"
                  className="input"
                  placeholder="Re-enter your new password"
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  autoComplete="new-password"
                />
              </div>

              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Updating password...' : 'Update password'}
              </button>

              <p className="text-sm text-[var(--text-muted)] text-center">
                <Link to="/forgot-password" className="text-brand-600 hover:text-brand-700 font-medium">
                  Request a new reset link
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
