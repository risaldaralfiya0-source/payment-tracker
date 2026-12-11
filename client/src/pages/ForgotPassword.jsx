import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getApiError } from '../utils/apiError';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const value = email.trim();
    if (!value) {
      setError('Please enter the email address for your account.');
      return;
    }
    if (!EMAIL_RE.test(value)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const data = await forgotPassword(value);
      setResult(data);
      toast.success('Password reset instructions created.');
    } catch (err) {
      setError(getApiError(err, 'Could not start the password reset. Please try again.'));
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
          <h1 className="text-2xl font-bold text-[var(--text)]">Forgot password</h1>
          <p className="text-[var(--text-muted)] mt-1">
            Enter your email and we'll help you reset your password.
          </p>
        </div>

        <div className="card p-6 sm:p-8">
          {result ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                {result.message}
              </div>

              {result.devResetToken ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
                  <p className="font-semibold">Development mode</p>
                  <p className="mt-1">
                    No email provider is configured yet. Use the secure link below to choose a new password.
                  </p>
                  <Link
                    to={`/reset-password?token=${encodeURIComponent(result.devResetToken)}`}
                    className="btn-primary w-full mt-3"
                  >
                    Reset password now
                  </Link>
                </div>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">
                  If you don't receive an email, check your spam folder or try again.
                </p>
              )}

              <Link to="/login" className="btn-secondary w-full">
                Back to sign in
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
                <label className="label" htmlFor="forgot-email">Email</label>
                <input
                  id="forgot-email"
                  type="email"
                  className="input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>

              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Creating reset link...' : 'Send reset link'}
              </button>

              <p className="text-sm text-[var(--text-muted)] text-center">
                Remembered your password?{' '}
                <Link to="/login" className="text-brand-600 hover:text-brand-700 font-medium">
                  Sign in
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
