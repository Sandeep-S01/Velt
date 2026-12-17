import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Code, Key, Layers, ShieldCheck, Webhook } from 'lucide-react';
import { VeltLogo } from '../components/VeltLogo';
import { API_BASE_URL, WIDGET_SCRIPT_URL } from '../lib/api';

const ENDPOINTS = [
  {
    method: 'POST',
    path: '/search',
    auth: 'X-API-Key header (search scope) or Bearer JWT',
    summary: 'Execute semantic + constraint product search against a store index.',
    body: '{"store_id": "store-123", "query": "black office shoes under 100", "limit": 10}',
  },
  {
    method: 'POST',
    path: '/widget/search',
    auth: 'Public Widget Token (X-Widget-Token or body token) + Origin allowlist',
    summary: 'Storefront-facing semantic search endpoint used by the embedded widget.',
    body: '{"store_id": "store-123", "query": "lightweight waterproof jacket", "limit": 6}',
  },
  {
    method: 'GET',
    path: '/widget/autocomplete?store_id={id}&q={prefix}',
    auth: 'Public Widget Token + Origin allowlist',
    summary: 'Fast prefix suggestions for storefront search inputs.',
    body: null,
  },
  {
    method: 'POST',
    path: '/stores/{store_id}/products/upload',
    auth: 'Bearer JWT (store owner) or X-API-Key (write scope)',
    summary: 'Ingest CSV or JSON product catalogs up to 10 MB directly into the store index.',
    body: null,
  },
  {
    method: 'POST',
    path: '/analytics/click',
    auth: 'Public Widget Token + search_event_token',
    summary: 'Record product click-through attribution tied to a search query event.',
    body: '{"store_id": "store-123", "product_id": "sku-42", "search_event_token": "..."}',
  },
];

export const Docs: React.FC = () => {
  const widgetSnippet = `<script
  src="${WIDGET_SCRIPT_URL}"
  data-store-id="your-store-id"
  data-api-url="${API_BASE_URL}"
  data-widget-token="your-widget-token">
</script>`;

  return (
    <div className="min-h-screen bg-neutral-background text-neutral-charcoal flex flex-col font-sans">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3 focus:py-2 focus:bg-neutral-charcoal focus:text-white focus:rounded-lg focus:text-xs focus:font-medium"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 text-neutral-charcoal hover:opacity-90 transition-opacity duration-150">
            <VeltLogo className="w-7 h-7 text-brand" />
            <span className="font-semibold text-base tracking-[-0.015em]">Velt</span>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
              API docs
            </span>
          </Link>
          <div className="flex items-center gap-4 text-xs font-medium">
            <Link
              to="/stores"
              className="inline-flex items-center gap-1.5 text-slate-700 hover:text-brand-dark transition-colors duration-150"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to console
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 max-w-5xl w-full mx-auto px-6 py-12 space-y-12 focus:outline-none">
        <section className="space-y-4">
          <p className="text-xs font-mono font-medium text-brand">
            Developer reference
          </p>
          <h1 className="text-3xl md:text-4xl font-semibold text-neutral-charcoal tracking-[-0.02em] leading-[1.15]">
            Velt API &amp; storefront widget reference
          </h1>
          <p className="text-base text-neutral-darkgray max-w-[65ch] leading-relaxed">
            Use the declarative storefront script for drop-in semantic search or call the REST API
            directly from your backend. Base API URL:{' '}
            <code className="font-mono text-xs text-slate-900 bg-slate-200 px-1.5 py-0.5 rounded break-all">
              {API_BASE_URL}
            </code>
          </p>
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-start gap-3 text-xs text-slate-700 max-w-[65ch]">
            <ShieldCheck className="w-4 h-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Interactive Swagger / OpenAPI endpoints (<code className="font-mono text-slate-900">/api/v1/docs</code>)
              are disabled in production for security hardening; all live endpoints and payloads are documented below.
            </span>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Code className="w-4 h-4 text-brand" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-neutral-charcoal tracking-[-0.015em]">1. Storefront embed script</h2>
          </div>
          <p className="text-sm text-neutral-darkgray max-w-[65ch]">
            Add this script tag to your storefront HTML. Set your allowed storefront origins inside{' '}
            <span className="font-semibold text-neutral-charcoal">Widget builder</span> so browser CORS permits search requests.
          </p>
          <pre
            tabIndex={0}
            role="region"
            aria-label="Storefront embed script example"
            className="bg-slate-950 text-slate-100 rounded-xl border border-slate-800 p-5 text-xs font-mono overflow-x-auto leading-relaxed"
          >
            <code>{widgetSnippet}</code>
          </pre>
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-brand" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-neutral-charcoal tracking-[-0.015em]">2. Authentication</h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-neutral-charcoal">Server-to-server API keys</h3>
              <p className="text-xs text-neutral-darkgray leading-relaxed">
                Send your secret key in the{' '}
                <code className="font-mono text-slate-900 bg-slate-100 px-1 py-0.5 rounded">X-API-Key</code>{' '}
                request header. Query-parameter API keys are rejected.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-neutral-charcoal">Public widget tokens</h3>
              <p className="text-xs text-neutral-darkgray leading-relaxed">
                Browser widgets use a revocable{' '}
                <code className="font-mono text-slate-900 bg-slate-100 px-1 py-0.5 rounded">widget_token</code>{' '}
                scoped only to widget search, config, autocomplete, and click attribution.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-brand" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-neutral-charcoal tracking-[-0.015em]">3. Core endpoints</h2>
          </div>
          <div className="space-y-4">
            {ENDPOINTS.map((ep) => (
              <div key={ep.path} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-xs font-semibold font-mono bg-slate-900 text-white">
                    {ep.method}
                  </span>
                  <code className="text-xs font-mono font-medium text-neutral-charcoal break-all">
                    {API_BASE_URL}
                    {ep.path}
                  </code>
                </div>
                <p className="text-xs text-neutral-darkgray">{ep.summary}</p>
                <p className="text-xs text-neutral-darkgray">
                  <span className="font-semibold text-neutral-charcoal">Auth:</span> {ep.auth}
                </p>
                {ep.body && (
                  <pre
                    tabIndex={0}
                    role="region"
                    aria-label={`${ep.method} ${ep.path} request payload`}
                    className="bg-slate-950 text-slate-100 rounded-lg p-3 text-xs font-mono overflow-x-auto"
                  >
                    <code>{ep.body}</code>
                  </pre>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Webhook className="w-4 h-4 text-brand" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-neutral-charcoal tracking-[-0.015em]">4. Shopify webhooks</h2>
          </div>
          <p className="text-xs text-neutral-darkgray leading-relaxed max-w-[65ch]">
            Shopify product create, update, and delete webhooks post to{' '}
            <code className="font-mono text-slate-900 bg-slate-200 px-1.5 py-0.5 rounded break-all">
              {API_BASE_URL}/webhooks/shopify
            </code>{' '}
            and are verified via <code className="font-mono text-slate-900">X-Shopify-Hmac-Sha256</code> before processing.
          </p>
        </section>
      </main>
    </div>
  );
};
