import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';
import { KeyRound, Mail, AlertCircle } from 'lucide-react';
import { VeltLogo } from '../../components/VeltLogo';

export const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Failed to sign in. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-background p-6">
      <div className="w-full max-w-md bg-white border border-neutral-charcoal/8 shadow-xs rounded-2xl p-8">
        
        {/* Brand */}
        <div className="text-center mb-8">
          <Link className="inline-flex font-sans text-lg font-semibold text-neutral-charcoal items-center gap-2 mb-4" to="/">
            <VeltLogo className="h-7 w-7 text-brand shrink-0" />
            <span>Velt</span>
          </Link>
          <h1 className="text-2xl font-semibold text-neutral-charcoal tracking-tight">Sign in to Velt</h1>
          <p className="text-sm text-neutral-mediumgray mt-1">Manage your storefront search console</p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <span className="text-sm text-red-700 font-semibold">{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-neutral-darkgray mb-2">
              Email address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-neutral-mediumgray">
                <Mail className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-neutral-charcoal placeholder-neutral-mediumgray text-sm focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 transition-colors"
                placeholder="you@example.com"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-neutral-darkgray mb-2">
              Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-neutral-mediumgray">
                <KeyRound className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-neutral-charcoal placeholder-neutral-mediumgray text-sm focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 transition-colors"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-brand text-white text-sm font-medium rounded-lg hover:bg-brand-dark active:scale-[0.98] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-neutral-mediumgray font-semibold">
          Have a beta invitation?{' '}
          <Link to="/signup" className="text-brand hover:underline font-bold">
            Redeem it
          </Link>
        </div>
      </div>
    </div>
  );
};
