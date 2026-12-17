import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { API_BASE_URL, api, WIDGET_SCRIPT_URL } from '../lib/api';
import { VeltLogo } from '../components/VeltLogo';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Code,
  Copy,
  Cpu,
  Database,
  Layers,
  LayoutGrid,
  Menu,
  X,
  XCircle,
} from 'lucide-react';

interface LiveDemoResponse {
  query: string;
  applied_filters: {
    price_min?: number;
    price_max?: number;
    in_stock?: boolean;
  };
  products: Array<{
    id: string;
    title: string;
    description: string;
    price: number;
    category: string;
    score: number;
  }>;
}

const PRESET_QUERIES = {
  jacket: 'I need a lightweight waterproof jacket',
  shoes: 'black office shoes under 100',
  hoodie: 'warm blue hoodie for winter',
};

const FAQS = [
  {
    q: 'What makes Velt different from traditional search?',
    a: "Traditional e-commerce search relies on exact keyword matching. If a customer searches 'warm blue winter jumper' and your product is tagged as 'ocean knit sweatshirt,' traditional search returns zero results. Velt translates catalogs and searches into vector embeddings, finding matches based on semantic meaning, intent, synonyms, and natural speech.",
  },
  {
    q: 'How does semantic search work?',
    a: 'Velt generates 384-dimensional vector representations of product titles, brands, categories, and descriptions using all-MiniLM-L6-v2. It compares each shopper query with those vectors, then combines semantic similarity with parsed price and stock filters.',
  },
  {
    q: 'Can I integrate with Shopify?',
    a: 'Yes. Connect a Shopify store through its OAuth authorization flow, then sync the catalog from the Velt console. You can also ingest products through the REST API or upload a CSV or JSON catalog file.',
  },
  {
    q: 'Do I need machine learning knowledge?',
    a: 'No machine learning knowledge is required. Velt provides a managed vector-indexing pipeline, configurable storefront widget, and query analytics console.',
  },
  {
    q: 'How fast can I deploy Velt?',
    a: 'After your catalog finishes syncing, you can configure the widget in the dashboard and add its script tag to your storefront. Indexing time scales with your catalog size.',
  },
];

export const LandingPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const [playgroundQuery, setPlaygroundQuery] = useState(PRESET_QUERIES.shoes);
  const [liveDemo, setLiveDemo] = useState<LiveDemoResponse | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoRetryNonce, setDemoRetryNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        mobileToggleRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    const query = playgroundQuery.trim();
    if (query.length < 2) {
      setLiveDemo(null);
      setDemoError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setDemoLoading(true);
      setDemoError(null);
      try {
        const result = await api.post<LiveDemoResponse>(
          '/demo/search',
          { query, limit: 3 },
          { signal: controller.signal },
        );
        setLiveDemo(result);
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setLiveDemo(null);
          setDemoError(err?.message || 'The live demo is temporarily unavailable.');
        }
      } finally {
        if (!controller.signal.aborted) setDemoLoading(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [playgroundQuery, demoRetryNonce]);

  const parsedPriceMatch = playgroundQuery.match(/(?:under|below|less than|<)\s*\$?\s*(\d+)/i);
  const fallbackMaxPrice = parsedPriceMatch ? Number(parsedPriceMatch[1]) : undefined;

  const handleLaunchApp = () => {
    navigate(isAuthenticated ? '/stores' : '/signup');
  };

  const widgetEmbedSnippet = `<script
  src="${WIDGET_SCRIPT_URL}"
  data-store-id="your-store-id"
  data-api-url="${API_BASE_URL}"
  data-widget-token="your-widget-token">
</script>`;

  const handleCopyScript = () => {
    navigator.clipboard.writeText(widgetEmbedSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-neutral-background text-neutral-charcoal font-sans antialiased selection:bg-brand-light/35 selection:text-brand-dark min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-3 focus:py-2 focus:bg-neutral-charcoal focus:text-white focus:rounded-lg focus:text-xs focus:font-medium"
      >
        Skip to content
      </a>
      {/* Sticky Header Navigation */}
      <nav
        aria-label="Primary navigation"
        className={`fixed top-0 left-0 w-full z-50 transition-[background-color,border-color] duration-200 ease-out ${
          scrolled
            ? 'bg-white/95 backdrop-blur-md border-b border-slate-200 py-3.5'
            : 'bg-white/85 backdrop-blur-sm border-b border-transparent py-3.5'
        }`}
      >
        <div className="max-w-6xl mx-auto px-6 flex justify-between items-center">
          <Link className="font-sans text-xl font-semibold tracking-[-0.015em] text-neutral-charcoal flex items-center gap-2" to="/">
            <VeltLogo className="h-7 w-7 shrink-0 text-brand" />
            <span>Velt</span>
          </Link>

          <div className="hidden lg:flex items-center gap-8">
            <a className="text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#product">Product</a>
            <a className="text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#features">Pipeline</a>
            <a className="text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#demo">Live search</a>
            <a className="text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#sdk">Widget SDK</a>
            <a className="text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#access">Beta access</a>
            <a className="text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#faq">FAQ</a>
          </div>

          <div className="hidden lg:flex items-center gap-3">
            <Link
              to={isAuthenticated ? '/stores' : '/login'}
              className="text-sm font-medium text-neutral-darkgray hover:text-neutral-charcoal px-3 py-2 transition-colors duration-150"
            >
              {isAuthenticated ? 'Console' : 'Sign in'}
            </Link>
            <button
              type="button"
              onClick={handleLaunchApp}
              className="bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-[background-color,transform] duration-150 active:scale-[0.97] cursor-pointer"
            >
              {isAuthenticated ? 'Open console' : 'Redeem beta invite'}
            </button>
          </div>

          <button
            ref={mobileToggleRef}
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden inline-flex items-center justify-center rounded-lg min-h-11 min-w-11 text-neutral-charcoal hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand transition-colors duration-150"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-b border-slate-200 px-6 py-5 space-y-2 absolute top-full left-0 w-full shadow-lg z-50 origin-top animate-dropdown-in">
            <div className="flex flex-col gap-1">
              <a onClick={() => setMobileMenuOpen(false)} className="min-h-11 flex items-center text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#product">Product</a>
              <a onClick={() => setMobileMenuOpen(false)} className="min-h-11 flex items-center text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#features">Pipeline</a>
              <a onClick={() => setMobileMenuOpen(false)} className="min-h-11 flex items-center text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#demo">Live search</a>
              <a onClick={() => setMobileMenuOpen(false)} className="min-h-11 flex items-center text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#sdk">Widget SDK</a>
              <a onClick={() => setMobileMenuOpen(false)} className="min-h-11 flex items-center text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#access">Beta access</a>
              <a onClick={() => setMobileMenuOpen(false)} className="min-h-11 flex items-center text-sm font-medium text-neutral-darkgray hover:text-brand transition-colors duration-150" href="#faq">FAQ</a>
              <hr className="border-slate-200 my-2" />
              <div className="flex items-center gap-4 justify-between pt-1">
                <Link
                  onClick={() => setMobileMenuOpen(false)}
                  to={isAuthenticated ? '/stores' : '/login'}
                  className="min-h-11 inline-flex items-center text-sm font-semibold text-neutral-charcoal"
                >
                  {isAuthenticated ? 'Console' : 'Sign in'}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLaunchApp();
                  }}
                  className="min-h-11 bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-[background-color,transform] duration-150 active:scale-[0.97]"
                >
                  {isAuthenticated ? 'Open console' : 'Redeem beta invite'}
                </button>
              </div>
            </div>
          </div>
        )}
      </nav>

      <main id="main-content" tabIndex={-1} className="w-full focus:outline-none">
        {/* Section 1: Hero */}
        <section id="product" className="hero-surface pt-28 md:pt-36 pb-16 md:pb-20 px-6 bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs font-mono font-medium text-brand">
                Storefront semantic search · Private beta
              </p>
              <h1 className="font-sans text-[clamp(1.85rem,7.5vw,2.25rem)] sm:text-5xl md:text-[56px] font-bold leading-[1.1] tracking-[-0.02em] text-neutral-charcoal break-words">
                Product search that understands shopper intent
              </h1>
              <p className="text-base md:text-lg text-neutral-darkgray max-w-xl leading-relaxed font-normal">
                Velt indexes your catalog into 384-dimensional vectors, parses natural-language price and stock constraints, and delivers a drop-in search overlay for Shopify and custom storefronts.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleLaunchApp}
                  className="min-h-11 bg-brand hover:bg-brand-dark text-white font-semibold text-sm px-6 py-3 rounded-xl transition-[background-color,transform] duration-150 active:scale-[0.97] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isAuthenticated ? 'Open console' : 'Redeem beta invite'} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <a
                  href="#demo"
                  className="min-h-11 inline-flex items-center justify-center bg-white border border-slate-300 hover:border-slate-400 text-neutral-charcoal font-semibold text-sm px-6 py-3 rounded-xl transition-[border-color,transform] duration-150 active:scale-[0.97] text-center"
                >
                  Try live search
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <span className="text-xs font-semibold text-neutral-charcoal">
                    Query architecture
                  </span>
                  <span className="font-mono text-xs font-medium text-neutral-mediumgray">
                    384-dim vectors
                  </span>
                </div>

                <dl className="space-y-3.5 text-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                    <dt className="font-medium text-neutral-darkgray">Dense embeddings</dt>
                    <dd className="font-mono text-xs font-medium text-neutral-charcoal tabular-nums bg-slate-100 px-2.5 py-1 rounded-md w-fit max-w-full [overflow-wrap:anywhere]">
                      384 dims · cosine
                    </dd>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                    <dt className="font-medium text-neutral-darkgray">Constraint parser</dt>
                    <dd className="font-mono text-xs font-medium text-neutral-charcoal bg-slate-100 px-2.5 py-1 rounded-md w-fit max-w-full [overflow-wrap:anywhere]">
                      price · stock · category
                    </dd>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                    <dt className="font-medium text-neutral-darkgray">Tenant isolation</dt>
                    <dd className="font-mono text-xs font-medium text-neutral-charcoal bg-slate-100 px-2.5 py-1 rounded-md w-fit max-w-full [overflow-wrap:anywhere]">
                      per-store collection
                    </dd>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                    <dt className="font-medium text-neutral-darkgray">Catalog sources</dt>
                    <dd className="font-mono text-xs font-medium text-neutral-charcoal bg-slate-100 px-2.5 py-1 rounded-md w-fit max-w-full [overflow-wrap:anywhere]">
                      Shopify · CSV · JSON
                    </dd>
                  </div>
                </dl>

                <div className="pt-3 border-t border-slate-100 text-xs text-neutral-mediumgray">
                  Every search records measured query latency, zero-result gaps, and click attribution per store.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Catalog Integration Pipeline */}
        <section id="features" className="py-16 md:py-24 px-6 bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-mono font-medium text-brand">Catalog pipeline</p>
              <h2 className="text-3xl md:text-4xl font-semibold text-neutral-charcoal tracking-[-0.02em] leading-[1.2]">
                From raw catalog feed to semantic overlay
              </h2>
              <p className="text-base text-neutral-darkgray font-normal leading-relaxed">
                Synchronize products from Shopify or structured files and compile isolated store vector indexes automatically.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-brand flex items-center justify-center">
                  <Database className="w-5 h-5" aria-hidden="true" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="font-semibold text-neutral-charcoal text-base">1. Connect source</h3>
                  <p className="text-xs text-neutral-darkgray mt-1.5 leading-relaxed">
                    Shopify OAuth sync, CSV/JSON upload, or direct REST API ingestion.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray">Shopify</span>
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray">CSV / JSON</span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-brand flex items-center justify-center">
                  <Cpu className="w-5 h-5" aria-hidden="true" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="font-semibold text-neutral-charcoal text-base">2. Vector embeddings</h3>
                  <p className="text-xs text-neutral-darkgray mt-1.5 leading-relaxed">
                    Titles, brands, categories, and descriptions are encoded into dense vectors.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray">384-dim vectors</span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-brand flex items-center justify-center">
                  <Layers className="w-5 h-5" aria-hidden="true" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="font-semibold text-neutral-charcoal text-base">3. Hybrid scoring</h3>
                  <p className="text-xs text-neutral-darkgray mt-1.5 leading-relaxed">
                    Combines cosine vector similarity, lexical overlap, and parsed price/stock bounds.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray">ChromaDB</span>
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray">PostgreSQL</span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-brand flex items-center justify-center">
                  <LayoutGrid className="w-5 h-5" aria-hidden="true" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="font-semibold text-neutral-charcoal text-base">4. Storefront overlay</h3>
                  <p className="text-xs text-neutral-darkgray mt-1.5 leading-relaxed">
                    Zero-dependency JS widget with customizable theme, autocomplete, and click attribution.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">Widget ready</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Keyword vs Semantic Comparison */}
        <section className="py-14 md:py-16 px-6 bg-neutral-background border-b border-slate-200">
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-mono font-medium text-brand">Relevance comparison</p>
              <h2 className="text-3xl md:text-4xl font-semibold text-neutral-charcoal tracking-[-0.02em] leading-[1.2]">
                Why literal keyword filters miss intent
              </h2>
              <p className="text-base text-neutral-darkgray font-normal leading-relaxed">
                When shoppers describe price and purpose in natural language, SQL substring queries miss valid products.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6 flex flex-col justify-between">
                <div className="space-y-5">
                  <div className="flex flex-wrap justify-between items-center gap-2 pb-4 border-b border-slate-100">
                    <span className="text-xs font-semibold text-neutral-charcoal">Keyword matching</span>
                    <span className="text-xs font-medium text-neutral-darkgray bg-slate-100 px-2.5 py-0.5 rounded">Legacy SQL</span>
                  </div>
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-neutral-mediumgray">Query</span>
                    <span className="font-mono font-semibold text-neutral-charcoal">"cheap running shoes"</span>
                  </div>
                  <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-800 font-semibold space-y-2">
                    <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> Exact token 'cheap' not present in product titles</div>
                    <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> No semantic vector similarity or price intent extraction</div>
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center text-xs text-neutral-darkgray font-medium">
                  <span className="inline-flex flex-wrap items-center justify-center gap-2"><XCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" /> 0 matching products returned</span>
                </div>
              </div>

              <div className="bg-white border border-slate-300 rounded-2xl p-6 md:p-8 space-y-6 flex flex-col justify-between shadow-sm">
                <div className="space-y-5">
                  <div className="flex flex-wrap justify-between items-center gap-2 pb-4 border-b border-slate-100">
                    <span className="text-xs font-semibold text-brand-dark">Velt semantic engine</span>
                    <span className="text-xs font-medium text-brand-dark bg-secondary-container/70 px-2.5 py-0.5 rounded">Vector + Filters</span>
                  </div>
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-neutral-mediumgray">Query</span>
                    <span className="font-mono font-semibold text-neutral-charcoal">"cheap running shoes"</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2 font-semibold text-neutral-darkgray">
                    <div className="flex items-center gap-2 text-neutral-charcoal"><Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" /> Semantic match: footwear &amp; running intent</div>
                    <div className="flex items-center gap-2 text-neutral-charcoal"><Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" /> Derived filter: price upper bound applied</div>
                    <div className="flex items-center gap-2 text-neutral-charcoal"><Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" /> Ranked by cosine similarity &amp; lexical overlap</div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-bold text-neutral-charcoal truncate">Road Runner Pro</div>
                    <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-xs tabular-nums">
                      <span className="font-bold text-neutral-charcoal">$45.00</span>
                      <span className="font-bold text-brand-dark">98% match</span>
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-bold text-neutral-charcoal truncate">Trail Lite Jogger</div>
                    <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-xs tabular-nums">
                      <span className="font-bold text-neutral-charcoal">$49.00</span>
                      <span className="font-bold text-brand-dark">95% match</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Live Semantic Search Playground */}
        <section id="demo" className="py-16 md:py-24 px-6 bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-mono font-medium text-brand">Interactive playground</p>
              <h2 className="text-3xl md:text-4xl font-semibold text-neutral-charcoal tracking-[-0.02em] leading-[1.2]">
                Test the live semantic parser
              </h2>
              <p className="text-base text-neutral-darkgray font-normal leading-relaxed">
                Enter any shopper query. Requests hit the live semantic search endpoint and apply extracted price and stock constraints.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 md:p-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-5 space-y-6">
                  <div className="space-y-2">
                    <label htmlFor="playground-query" className="text-xs font-medium text-neutral-charcoal block">
                      Customer search query
                    </label>
                    <input
                      id="playground-query"
                      type="text"
                      value={playgroundQuery}
                      onChange={(e) => setPlaygroundQuery(e.target.value)}
                      className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl text-base sm:text-sm font-medium text-neutral-charcoal focus:outline-none focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand transition-[border-color,box-shadow] duration-150"
                      placeholder="e.g. waterproof running jacket under $120"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <span className="text-xs font-medium text-neutral-mediumgray block">Query presets</span>
                    <div className="space-y-2">
                      {(Object.keys(PRESET_QUERIES) as Array<keyof typeof PRESET_QUERIES>).map((key) => {
                        const q = PRESET_QUERIES[key];
                        const isSelected = playgroundQuery === q;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setPlaygroundQuery(q)}
                            className={`w-full text-left px-4 py-3 rounded-xl border text-xs font-medium transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] flex items-center justify-between gap-2 cursor-pointer ${
                              isSelected
                                ? 'border-brand bg-secondary-container/60 text-brand-dark'
                                : 'border-slate-200 bg-white hover:border-slate-300 text-neutral-darkgray'
                            }`}
                          >
                            <span>"{q}"</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-neutral-charcoal">
                      Live query execution
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                      <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                        <div className="text-xs font-medium text-neutral-mediumgray">Search mode</div>
                        <div className="text-sm font-semibold text-neutral-charcoal mt-1">Semantic</div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                        <div className="text-xs font-medium text-neutral-mediumgray">Min price</div>
                        <div className="text-sm font-semibold text-neutral-charcoal mt-1">
                          {liveDemo?.applied_filters.price_min !== undefined ? `$${liveDemo.applied_filters.price_min}` : 'Any'}
                        </div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                        <div className="text-xs font-medium text-neutral-mediumgray">Max price</div>
                        <div className="text-sm font-semibold text-neutral-charcoal mt-1">
                          {liveDemo?.applied_filters.price_max !== undefined
                            ? `$${liveDemo.applied_filters.price_max}`
                            : fallbackMaxPrice !== undefined
                              ? `$${fallbackMaxPrice}`
                              : 'Any'}
                        </div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                        <div className="text-xs font-medium text-neutral-mediumgray">Results</div>
                        <div className="text-sm font-semibold text-neutral-charcoal mt-1">
                          {demoLoading ? 'Searching…' : (liveDemo?.products.length ?? 0)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 min-h-[168px]" aria-live="polite">
                    <h3 className="text-sm font-semibold text-neutral-charcoal">
                      Matching catalog products
                    </h3>

                    {demoLoading && !liveDemo ? (
                      <div className="text-center py-10 bg-slate-50 border border-slate-200 rounded-xl">
                        <p className="text-xs text-neutral-mediumgray font-medium">Running a live semantic search…</p>
                      </div>
                    ) : demoError ? (
                      <div role="status" className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-neutral-charcoal">
                            Live API unavailable — showing constraint parser preview
                          </span>
                          <button
                            type="button"
                            onClick={() => setDemoRetryNonce((n) => n + 1)}
                            className="text-xs font-semibold text-brand hover:underline cursor-pointer"
                          >
                            Retry live search
                          </button>
                        </div>
                        <p className="text-xs text-neutral-mediumgray leading-relaxed">
                          Query <code className="font-mono text-neutral-charcoal bg-white border border-slate-200 px-1.5 py-0.5 rounded">"{playgroundQuery}"</code>
                          {fallbackMaxPrice !== undefined
                            ? ` parsed a $${fallbackMaxPrice} upper price filter for semantic vector ranking.`
                            : ' is ready for semantic vector ranking once the search API responds.'}
                        </p>
                      </div>
                    ) : liveDemo && liveDemo.products.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {liveDemo.products.map((prod) => (
                          <div key={prod.id} className="border border-slate-200 rounded-xl p-4 bg-slate-50 flex flex-col justify-between">
                            <div>
                              <span className="text-xs px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray font-medium">
                                {prod.category}
                              </span>
                              <h4 className="font-semibold text-xs text-neutral-charcoal mt-2 line-clamp-2">{prod.title}</h4>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between gap-2 tabular-nums">
                              <span className="text-xs font-semibold text-neutral-charcoal">${prod.price.toFixed(2)}</span>
                              <span className="text-xs font-medium text-brand-dark whitespace-nowrap">
                                {Math.max(0, Math.min(100, Math.round(prod.score * 100)))}% match
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-10 bg-slate-50 border border-dashed border-slate-300 rounded-xl">
                        <p className="text-xs text-neutral-mediumgray font-medium">No products matched this request and its constraints.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Widget Integration Snippet */}
        <section id="sdk" className="py-16 md:py-20 px-6 bg-neutral-background border-b border-slate-200">
          <div className="max-w-4xl mx-auto space-y-10">
            <div className="space-y-3">
              <p className="text-xs font-mono font-medium text-brand">Widget SDK</p>
              <h2 className="text-3xl md:text-4xl font-semibold text-neutral-charcoal tracking-[-0.02em] leading-[1.2]">
                Embed in one script tag
              </h2>
              <p className="text-base text-neutral-darkgray font-normal leading-relaxed">
                Include the storefront script with your store ID, API URL, and public widget token—or instantiate <code className="font-mono text-xs text-slate-900 bg-slate-200 px-1.5 py-0.5 rounded [overflow-wrap:anywhere]">SmartSearchWidget</code> programmatically.
              </p>
            </div>

            <div className="bg-slate-950 rounded-2xl border border-slate-800 p-6 md:p-8 text-white space-y-5">
              <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2">
                  <Code className="w-4 h-4 text-brand-light" aria-hidden="true" />
                  <span className="text-xs font-medium text-slate-300">Storefront embed script</span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="min-h-11 sm:min-h-0 flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-xs font-medium text-slate-200 transition-[background-color,transform] duration-150 active:scale-[0.97] cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy snippet
                    </>
                  )}
                </button>
              </div>

              <pre
                tabIndex={0}
                role="region"
                aria-label="Storefront embed script snippet"
                className="p-4 rounded-xl bg-black/50 border border-slate-800 font-mono text-xs text-brand-light select-all overflow-x-auto leading-relaxed"
              >
                {widgetEmbedSnippet}
              </pre>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-800 text-slate-400 text-xs">
                <div>
                  <h3 className="font-semibold text-white mb-1">Zero dependencies</h3>
                  <p className="text-xs leading-relaxed">Plain vanilla JS bundle works across Shopify, static HTML, React, and Vue.</p>
                </div>
                <div>
                  <h3 className="font-semibold text-white mb-1">Scoped widget token</h3>
                  <p className="text-xs leading-relaxed">Public token restricts access to search, autocomplete, and widget config.</p>
                </div>
                <div>
                  <h3 className="font-semibold text-white mb-1">Headless JSON API</h3>
                  <p className="text-xs leading-relaxed">Query vector endpoints directly from your own backend with private API keys.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 6: Private Beta Access */}
        <section id="access" className="py-14 md:py-16 px-6 bg-white border-b border-slate-200">
          <div className="max-w-4xl mx-auto">
            <div className="border border-slate-200 rounded-2xl p-6 sm:p-8 md:p-12 bg-slate-50 space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-mono font-medium text-brand">Private beta</p>
                <h2 className="text-3xl md:text-4xl font-semibold text-neutral-charcoal tracking-[-0.02em] leading-[1.2]">
                  Test Velt with your own catalog
                </h2>
                <p className="text-base text-neutral-darkgray font-normal leading-relaxed max-w-2xl">
                  Velt is currently offered as an invite-only private beta. Pricing, catalog limits, and service commitments will be published after production usage and reliability are measured.
                </p>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm font-medium text-neutral-darkgray [overflow-wrap:anywhere]">
                <li className="flex items-start gap-2"><Check className="w-4 h-4 text-brand mt-0.5 shrink-0" aria-hidden="true" /> Shopify, CSV, and JSON catalog ingestion</li>
                <li className="flex items-start gap-2"><Check className="w-4 h-4 text-brand mt-0.5 shrink-0" aria-hidden="true" /> Semantic search with catalog constraints</li>
                <li className="flex items-start gap-2"><Check className="w-4 h-4 text-brand mt-0.5 shrink-0" aria-hidden="true" /> Configurable storefront search widget</li>
                <li className="flex items-start gap-2"><Check className="w-4 h-4 text-brand mt-0.5 shrink-0" aria-hidden="true" /> Query, click, and zero-result analytics</li>
              </ul>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleLaunchApp}
                  className="w-full sm:w-auto max-w-full min-h-11 inline-flex items-center justify-center gap-2 bg-brand hover:bg-brand-dark px-6 py-3 rounded-xl text-sm font-semibold text-white transition-[background-color,transform] duration-150 active:scale-[0.97] cursor-pointer whitespace-normal text-center"
                >
                  Redeem beta invite <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 7: FAQ */}
        <section id="faq" className="py-16 md:py-20 px-6 bg-neutral-background border-b border-slate-200">
          <div className="max-w-4xl mx-auto space-y-10">
            <div className="space-y-3">
              <p className="text-xs font-mono font-medium text-brand">Frequently asked questions</p>
              <h2 className="text-3xl md:text-4xl font-semibold text-neutral-charcoal tracking-[-0.02em] leading-[1.2]">
                Common technical questions
              </h2>
            </div>

            <div className="space-y-3 bg-white border border-slate-200 rounded-2xl p-6 md:p-8">
              {FAQS.map((faq, index) => {
                const isOpen = openFaq === index;
                const panelId = `faq-panel-${index}`;
                return (
                  <div key={faq.q} className="border-b border-slate-100 last:border-0 pb-4 pt-4 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : index)}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="flex justify-between items-center gap-4 w-full text-left font-semibold text-base text-neutral-charcoal hover:text-brand transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-md cursor-pointer"
                    >
                      <span className="min-w-0">{faq.q}</span>
                      <ChevronDown
                        className={`w-5 h-5 text-neutral-mediumgray shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    <div id={panelId} hidden={!isOpen} className="mt-3">
                      <p className="text-sm text-neutral-darkgray leading-relaxed font-normal">
                        {faq.a}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 8: Final CTA Banner (Matte Dark Anchor) */}
        <section className="py-20 md:py-24 px-6 bg-neutral-charcoal text-center">
          <div className="max-w-3xl mx-auto space-y-6">
            <h2 className="font-sans text-3xl md:text-5xl font-bold leading-[1.1] tracking-[-0.02em] text-white">
              Upgrade your store search relevance today
            </h2>
            <p className="text-base md:text-lg text-slate-300 max-w-xl mx-auto font-normal">
              Connect a catalog, let Velt index it, and add semantic product discovery to your storefront.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleLaunchApp}
                className="w-full sm:w-auto max-w-full min-h-11 inline-flex items-center justify-center gap-2.5 bg-white hover:bg-slate-100 text-neutral-charcoal font-semibold text-sm px-7 py-3.5 rounded-xl transition-[background-color,transform] duration-150 active:scale-[0.97] cursor-pointer"
              >
                {isAuthenticated ? 'Open console' : 'Redeem beta invite'}
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-14 text-neutral-mediumgray">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-8 pb-10 border-b border-slate-200">
            <div className="sm:col-span-2 space-y-3">
              <Link className="font-sans text-lg font-semibold tracking-[-0.015em] text-neutral-charcoal flex items-center gap-2" to="/">
                <VeltLogo className="h-6 w-6 shrink-0 text-brand" />
                <span>Velt</span>
              </Link>
              <p className="text-xs font-normal text-neutral-mediumgray max-w-sm leading-relaxed">
                Semantic search infrastructure for modern storefronts. Connect your catalog, deploy the widget, and measure real search performance.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-neutral-charcoal">Product</h3>
              <ul className="space-y-2 text-xs font-medium">
                <li><a className="hover:text-brand transition-colors duration-150" href="#product">Architecture</a></li>
                <li><a className="hover:text-brand transition-colors duration-150" href="#features">Catalog pipeline</a></li>
                <li><a className="hover:text-brand transition-colors duration-150" href="#demo">Live search</a></li>
                <li><a className="hover:text-brand transition-colors duration-150" href="#access">Beta access</a></li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-neutral-charcoal">Catalog sources</h3>
              <ul className="space-y-2 text-xs font-medium">
                <li>Shopify stores</li>
                <li>CSV uploads</li>
                <li>JSON uploads</li>
                <li>Product API</li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-neutral-charcoal">Developers</h3>
              <ul className="space-y-2 text-xs font-medium">
                <li><Link className="hover:text-brand transition-colors duration-150" to="/docs">API documentation</Link></li>
                <li><a className="hover:text-brand transition-colors duration-150" href="#sdk">Widget setup</a></li>
                <li><a className="hover:text-brand transition-colors duration-150" href="#demo">Live API demo</a></li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-neutral-charcoal">Policies</h3>
              <ul className="space-y-2 text-xs font-medium">
                <li><Link className="hover:text-brand transition-colors duration-150" to="/privacy">Privacy policy</Link></li>
                <li><Link className="hover:text-brand transition-colors duration-150" to="/terms">Terms of service</Link></li>
                <li><Link className="hover:text-brand transition-colors duration-150" to="/data-retention">Data retention</Link></li>
                <li><Link className="hover:text-brand transition-colors duration-150" to="/support">Support &amp; incidents</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs font-medium">
            <span>&copy; {new Date().getFullYear()} Velt AI. Built for semantic product discovery.</span>
            <a className="hover:text-brand transition-colors duration-150" href="mailto:support@velt.ai">support@velt.ai</a>
          </div>
        </div>
      </footer>
    </div>
  );
};
