import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { VeltLogo } from '../components/VeltLogo';

export const NotFound: React.FC = () => (
  <div className="min-h-screen bg-neutral-background text-neutral-charcoal flex flex-col">
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3 focus:py-2 focus:bg-neutral-charcoal focus:text-white focus:rounded-lg focus:text-xs focus:font-medium"
    >
      Skip to content
    </a>
    <header className="border-b border-slate-200 bg-white">
      <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-2 text-lg font-semibold tracking-[-0.015em] text-neutral-charcoal">
          <VeltLogo className="h-6 w-6 shrink-0 text-brand" />
          <span>Velt</span>
        </Link>
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Velt
        </Link>
      </div>
    </header>

    <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center px-6 py-16 focus:outline-none">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center space-y-5">
        <p className="text-xs font-mono font-medium text-brand">404 error</p>
        <h1 className="text-3xl font-semibold tracking-[-0.02em] text-neutral-charcoal">Page not found</h1>
        <p className="text-sm text-neutral-mediumgray leading-relaxed">
          The page you requested does not exist or may have moved. Return to the Velt storefront search overview or contact support.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="px-5 py-2.5 bg-brand hover:bg-brand-dark text-white text-sm font-medium rounded-xl transition-colors duration-150"
          >
            Back to home
          </Link>
          <Link
            to="/support"
            className="px-5 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-neutral-charcoal text-sm font-medium rounded-xl transition-colors duration-150"
          >
            Contact support
          </Link>
        </div>
      </div>
    </main>
  </div>
);
