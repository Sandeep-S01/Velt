import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';
import { KeyRound, Mail, User, AlertCircle } from 'lucide-react';
import { VeltLogo } from '../../components/VeltLogo';

export const Signup: React.FC = () => {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      setLoading(false);
      return;
    }

    try {
      if (!acceptTerms) {
        setError('You must accept the Terms of Service and Privacy Policy.');
        setLoading(false);
        return;
      }

      await register(email, fullName, password, inviteCode);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-background p-4 sm:p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">

        {/* Brand */}
        <div className="text-center mb-8">
          <Link className="inline-flex font-sans text-2xl font-semibold tracking-[-0.015em] text-neutral-charcoal items-center gap-2 mb-3" to="/">
            <VeltLogo className="h-8 w-8 shrink-0 text-brand" />
            <span className="text-xl font-semibold">Velt</span>
          </Link>
          <h1 className="text-2xl font-semibold text-neutral-charcoal tracking-[-0.02em] mt-2">Create your account</h1>
          <p className="text-sm text-neutral-mediumgray font-normal mt-1">Redeem your private beta invitation</p>
        </div>

        {/* Error Alert */}
        {error && (
          <div role="alert" className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="text-sm text-red-700 font-medium">{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="signup-full-name" className="block text-sm font-medium text-neutral-darkgray mb-2">
              Full name
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-neutral-mediumgray">
                <User className="w-4 h-4" aria-hidden="true" />
              </span>
              <input
                id="signup-full-name"
                name="fullName"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="block w-full pl-10 pr-4 py-3 bg-white border border-slate-300 rounded-xl text-neutral-charcoal placeholder-neutral-mediumgray text-base sm:text-sm focus:outline-none focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand transition-colors duration-150"
                placeholder="Sarah Johnson"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-sm font-medium text-neutral-darkgray mb-2">
              Email address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-neutral-mediumgray">
                <Mail className="w-4 h-4" aria-hidden="true" />
              </span>
              <input
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full pl-10 pr-4 py-3 bg-white border border-slate-300 rounded-xl text-neutral-charcoal placeholder-neutral-mediumgray text-base sm:text-sm focus:outline-none focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand transition-colors duration-150"
                placeholder="sarah@example.com"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-sm font-medium text-neutral-darkgray mb-2">
              Password (8+ characters)
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-neutral-mediumgray">
                <KeyRound className="w-4 h-4" aria-hidden="true" />
              </span>
              <input
                id="signup-password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full pl-10 pr-4 py-3 bg-white border border-slate-300 rounded-xl text-neutral-charcoal placeholder-neutral-mediumgray text-base sm:text-sm focus:outline-none focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand transition-colors duration-150"
                placeholder="••••••••"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-invite-code" className="block text-sm font-medium text-neutral-darkgray mb-2">
              Beta invite code
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-neutral-mediumgray">
                <KeyRound className="w-4 h-4" aria-hidden="true" />
              </span>
              <input
                id="signup-invite-code"
                name="inviteCode"
                type="text"
                required
                autoComplete="off"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                className="block w-full pl-10 pr-4 py-3 bg-white border border-slate-300 rounded-xl text-neutral-charcoal placeholder-neutral-mediumgray text-base sm:text-sm focus:outline-none focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand transition-colors duration-150"
                placeholder="VELT-BETA-2026"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 text-xs text-neutral-darkgray leading-relaxed">
            <input
              type="checkbox"
              required
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-brand"
            />
            <span>
              I agree to the <Link className="font-medium text-brand hover:underline" to="/terms" target="_blank">Terms of Service</Link>{' '}
              and acknowledge the <Link className="font-medium text-brand hover:underline" to="/privacy" target="_blank">Privacy Policy</Link>.
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-brand text-white font-semibold rounded-xl hover:bg-brand-dark transition-[background-color,transform] duration-150 enabled:active:scale-[0.97] flex items-center justify-center gap-2 cursor-pointer disabled:bg-slate-200 disabled:text-slate-600 disabled:cursor-not-allowed"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" aria-label="Creating account"></div>
            ) : (
              'Create account'
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-neutral-mediumgray">
          Already have an account?{' '}
          <Link to="/login" className="text-brand hover:underline font-medium">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
};
