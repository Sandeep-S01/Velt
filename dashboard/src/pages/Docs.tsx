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
    <div className="min-h-screen bg-slate-50 text-neutral-charcoal flex flex-col font-sans">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 text-neutral-charcoal hover:opacity-90">
            <VeltLogo className="w-7 h-7" />
            <span className="font-black text-base tracking-tight">Velt</span>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
              API Docs
            </span>
          </Link>
          <div className="flex items-center gap-4 text-xs font-bold">
            <Link
              to="/stores"
              className="inline-flex items-center gap-1.5 text-slate-700 hover:text-brand-dark transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to Console
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-12 space-y-12">
        <section className="space-y-4">
          <p className="text-xs font-extrabold text-brand-dark uppercase tracking-widest">
            Developer Reference
          </p>
          <h1 className="text-3xl md:text-4xl font-black text-neutral-charcoal tracking-tight">
            Velt API &amp; Storefront Widget Reference
          </h1>
          <p className="text-base text-slate-600 max-w-3xl leading-relaxed">
            Use the declarative storefront script for drop-in semantic search or call the REST API
            directly from your backend. Base API URL:{' '}
            <code className="font-mono text-xs text-slate-900 bg-slate-200 px-1.5 py-0.5 rounded">
              {API_BASE_URL}
            </code>
          </p>
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-start gap-3 text-xs text-slate-700">
            <ShieldCheck className="w-4 h-4 text-brand-dark shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Interactive Swagger / OpenAPI endpoints (<code className="font-mono text-slate-900">/api/v1/docs</code>)
              are disabled in production for security hardening; all live endpoints and payloads are documented below.
            </span>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Code className="w-4 h-4 text-brand-dark" aria-hidden="true" />
            <h2 className="text-xl font-extrabold text-neutral-charcoal">1. Storefront Embed Script</h2>
          </div>
          <p className="text-sm text-slate-600">
            Add this script tag to your storefront HTML. Set your allowed storefront origins inside{' '}
            <span className="font-semibold text-neutral-charcoal">Widget Builder</span> so browser CORS permits search requests.
          </p>
          <pre
            tabIndex={0}
            className="bg-slate-950 text-slate-100 rounded-xl border border-slate-800 p-5 text-xs font-mono overflow-x-auto leading-relaxed"
          >
            <code>{widgetSnippet}</code>
          </pre>
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-brand-dark" aria-hidden="true" />
            <h2 className="text-xl font-extrabold text-neutral-charcoal">2. Authentication</h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-bold text-neutral-charcoal">Server-to-Server API Keys</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Send your secret key in the{' '}
                <code className="font-mono text-slate-900 bg-slate-100 px-1 py-0.5 rounded">X-API-Key</code>{' '}
                request header. Query-parameter API keys are rejected.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-bold text-neutral-charcoal">Public Widget Tokens</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Browser widgets use a revocable{' '}
                <code className="font-mono text-slate-900 bg-slate-100 px-1 py-0.5 rounded">widget_token</code>{' '}
                scoped only to widget search, config, autocomplete, and click attribution.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-brand-dark" aria-hidden="true" />
            <h2 className="text-xl font-extrabold text-neutral-charcoal">3. Core Endpoints</h2>
          </div>
          <div className="space-y-4">
            {ENDPOINTS.map((ep) => (
              <div key={ep.path} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[11px] font-extrabold font-mono bg-slate-900 text-white">
                    {ep.method}
                  </span>
                  <code className="text-xs font-mono font-bold text-neutral-charcoal break-all">
                    {API_BASE_URL}
                    {ep.path}
                  </code>
                </div>
                <p className="text-xs text-slate-700">{ep.summary}</p>
                <p className="text-[11px] text-slate-600">
                  <span className="font-bold text-slate-800">Auth:</span> {ep.auth}
                </p>
                {ep.body && (
                  <pre
                    tabIndex={0}
                    className="bg-slate-950 text-slate-100 rounded-lg p-3 text-[11px] font-mono overflow-x-auto"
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
            <Webhook className="w-4 h-4 text-brand-dark" aria-hidden="true" />
            <h2 className="text-xl font-extrabold text-neutral-charcoal">4. Shopify Webhooks</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Shopify product create, update, and delete webhooks post to{' '}
            <code className="font-mono text-slate-900 bg-slate-200 px-1.5 py-0.5 rounded">
              {API_BASE_URL}/webhooks/shopify
            </code>{' '}
            and are verified via <code className="font-mono text-slate-900">X-Shopify-Hmac-Sha256</code> before processing.
          </p>
        </section>
      </main>
    </div>
  );
};
