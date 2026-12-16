import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { VeltLogo } from '../components/VeltLogo';

export const NotFound: React.FC = () => (
  <div className="min-h-screen bg-neutral-background text-neutral-charcoal flex flex-col">
    <header className="border-b border-slate-200 bg-white">
      <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-neutral-charcoal">
          <VeltLogo className="h-6 w-6 text-brand shrink-0" />
          <span>Velt</span>
        </Link>
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-bold text-neutral-darkgray hover:text-brand">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Velt
        </Link>
      </div>
    </header>

    <main className="flex-1 flex items-center justify-center px-6 py-16">
      <div className="max-w-md w-full bg-white border border-neutral-charcoal/8 rounded-2xl p-8 text-center shadow-xs space-y-4">
        <p className="text-xs font-mono text-brand-dark">404 error</p>
        <h1 className="text-3xl font-semibold tracking-tight text-neutral-charcoal">Page not found</h1>
        <p className="text-sm text-neutral-mediumgray leading-relaxed">
          The page you requested does not exist or may have moved. Return to the Velt storefront search overview or contact support.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="px-5 py-2.5 bg-brand hover:bg-brand-dark text-white text-sm font-medium rounded-lg transition-colors"
          >
            Go to Home
          </Link>
          <Link
            to="/support"
            className="px-5 py-2.5 bg-neutral-lightgray hover:bg-slate-200/80 border border-neutral-charcoal/8 text-neutral-charcoal text-sm font-medium rounded-lg transition-colors"
          >
            Support
          </Link>
        </div>
      </div>
    </main>
  </div>
);
