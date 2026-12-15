import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { API_BASE_URL, api, getApiDocsUrl, WIDGET_SCRIPT_URL } from '../lib/api';
import { VeltLogo } from '../components/VeltLogo';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Code,
  Copy,
  Cpu,
  Database,
  ExternalLink,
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
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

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
  }, [playgroundQuery]);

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
    <div className="bg-white text-neutral-charcoal font-sans antialiased overflow-x-hidden selection:bg-brand-light/35 selection:text-brand-dark min-h-screen">
      {/* Sticky Header Navigation */}
      <nav
        className={`fixed top-0 left-0 w-full z-50 transition-all duration-200 ${
          scrolled
            ? 'bg-white/95 backdrop-blur-md border-b border-slate-200 py-3.5'
            : 'bg-white/80 backdrop-blur-sm border-b border-transparent py-5'
        }`}
      >
        <div className="max-w-6xl mx-auto px-6 flex justify-between items-center">
          <Link className="font-sans text-xl font-bold tracking-tight text-neutral-charcoal flex items-center gap-2" to="/">
            <VeltLogo className="h-7 w-7 shrink-0" />
            <span className="font-extrabold tracking-tight">Velt</span>
          </Link>

          <div className="hidden lg:flex items-center gap-8">
            <a className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark transition-colors" href="#product">Product</a>
            <a className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark transition-colors" href="#features">Pipeline</a>
            <a className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark transition-colors" href="#demo">Live Search</a>
            <a className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark transition-colors" href="#sdk">Widget SDK</a>
            <a className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark transition-colors" href="#access">Beta Access</a>
            <a className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark transition-colors" href="#faq">FAQ</a>
          </div>

          <div className="hidden lg:flex items-center gap-3">
            <Link
              to={isAuthenticated ? '/stores' : '/login'}
              className="text-sm font-semibold text-neutral-darkgray hover:text-neutral-charcoal px-3 py-2 transition-colors"
            >
              {isAuthenticated ? 'Console' : 'Login'}
            </Link>
            <button
              type="button"
              onClick={handleLaunchApp}
              className="bg-brand hover:bg-brand-dark text-white text-sm font-bold px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              {isAuthenticated ? 'Dashboard' : 'Get Started'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden inline-flex items-center justify-center rounded-lg p-1.5 text-neutral-charcoal hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-b border-slate-200 px-6 py-6 space-y-4 absolute top-full left-0 w-full shadow-lg z-50">
            <div className="flex flex-col gap-3">
              <a onClick={() => setMobileMenuOpen(false)} className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark" href="#product">Product</a>
              <a onClick={() => setMobileMenuOpen(false)} className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark" href="#features">Pipeline</a>
              <a onClick={() => setMobileMenuOpen(false)} className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark" href="#demo">Live Search</a>
              <a onClick={() => setMobileMenuOpen(false)} className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark" href="#sdk">Widget SDK</a>
              <a onClick={() => setMobileMenuOpen(false)} className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark" href="#access">Beta Access</a>
              <a onClick={() => setMobileMenuOpen(false)} className="text-sm font-semibold text-neutral-darkgray hover:text-brand-dark" href="#faq">FAQ</a>
              <hr className="border-slate-200" />
              <div className="flex items-center gap-4 justify-between pt-1">
                <Link
                  onClick={() => setMobileMenuOpen(false)}
                  to={isAuthenticated ? '/stores' : '/login'}
                  className="text-sm font-bold text-neutral-charcoal"
                >
                  {isAuthenticated ? 'Console' : 'Login'}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLaunchApp();
                  }}
                  className="bg-brand hover:bg-brand-dark text-white text-sm font-bold px-5 py-2.5 rounded-xl transition-colors"
                >
                  {isAuthenticated ? 'Dashboard' : 'Get Started'}
                </button>
              </div>
            </div>
          </div>
        )}
      </nav>

      <main className="w-full">
        {/* Section 1: Hero */}
        <section id="product" className="hero-surface pt-32 md:pt-40 pb-20 px-6 border-b border-slate-200">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs font-extrabold uppercase tracking-widest text-brand-dark">
                Storefront Semantic Search · Private Beta
              </p>
              <h1 className="font-sans text-4xl sm:text-5xl md:text-[56px] font-extrabold leading-[1.08] tracking-tight text-neutral-charcoal">
                Product search that understands shopper intent.
              </h1>
              <p className="text-base md:text-lg text-neutral-darkgray max-w-xl leading-relaxed font-medium">
                Velt indexes your catalog into 384-dimensional vectors, parses natural-language price and stock constraints, and delivers a drop-in search overlay for Shopify and custom storefronts.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleLaunchApp}
                  className="bg-brand hover:bg-brand-dark text-white font-bold text-sm px-6 py-3.5 rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  Start Building Free <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <a
                  href="#demo"
                  className="bg-white border border-slate-300 hover:border-slate-400 text-neutral-charcoal font-bold text-sm px-6 py-3.5 rounded-xl transition-colors text-center"
                >
                  Try Live Search
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-charcoal">
                    Query Architecture
                  </span>
                  <span className="font-mono text-xs font-semibold text-neutral-mediumgray">
                    all-MiniLM-L6-v2
                  </span>
                </div>

                <dl className="space-y-4 text-sm">
                  <div className="flex items-start justify-between gap-4">
                    <dt className="font-semibold text-neutral-darkgray">Dense embeddings</dt>
                    <dd className="font-mono text-xs font-bold text-neutral-charcoal tabular-nums bg-slate-100 px-2.5 py-1 rounded-md">
                      384 dims · cosine
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="font-semibold text-neutral-darkgray">Constraint parser</dt>
                    <dd className="font-mono text-xs font-bold text-neutral-charcoal bg-slate-100 px-2.5 py-1 rounded-md">
                      price · stock · category
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="font-semibold text-neutral-darkgray">Tenant isolation</dt>
                    <dd className="font-mono text-xs font-bold text-neutral-charcoal bg-slate-100 px-2.5 py-1 rounded-md">
                      per-store collection
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="font-semibold text-neutral-darkgray">Catalog sources</dt>
                    <dd className="font-mono text-xs font-bold text-neutral-charcoal bg-slate-100 px-2.5 py-1 rounded-md">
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
        <section id="features" className="py-20 px-6 bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-extrabold text-brand-dark uppercase tracking-widest">Catalog Pipeline</p>
              <h2 className="text-3xl md:text-4xl font-black text-neutral-charcoal tracking-tight">
                From raw catalog feed to semantic overlay
              </h2>
              <p className="text-base text-neutral-mediumgray font-medium leading-relaxed">
                Synchronize products from Shopify or structured files and compile isolated store vector indexes automatically.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-brand-dark flex items-center justify-center">
                  <Database className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-bold text-neutral-charcoal text-base">1. Connect Source</h3>
                  <p className="text-xs text-neutral-mediumgray mt-1.5 leading-relaxed">
                    Shopify OAuth sync, CSV/JSON upload, or direct REST API ingestion.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray">Shopify</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray">CSV / JSON</span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-brand-dark flex items-center justify-center">
                  <Cpu className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-bold text-neutral-charcoal text-base">2. Vector Embeddings</h3>
                  <p className="text-xs text-neutral-mediumgray mt-1.5 leading-relaxed">
                    Titles, brands, categories, and descriptions are encoded into dense vectors.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray">all-MiniLM-L6-v2</span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-brand-dark flex items-center justify-center">
                  <Layers className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-bold text-neutral-charcoal text-base">3. Hybrid Scoring</h3>
                  <p className="text-xs text-neutral-mediumgray mt-1.5 leading-relaxed">
                    Combines cosine vector similarity, lexical overlap, and parsed price/stock bounds.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray">ChromaDB</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray">PostgreSQL</span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-emerald-700 flex items-center justify-center">
                  <LayoutGrid className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-bold text-neutral-charcoal text-base">4. Storefront Overlay</h3>
                  <p className="text-xs text-neutral-mediumgray mt-1.5 leading-relaxed">
                    Zero-dependency JS widget with customizable theme, autocomplete, and click attribution.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">Widget Ready</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Keyword vs Semantic Comparison */}
        <section className="py-20 px-6 bg-slate-50 border-b border-slate-200">
          <div className="max-w-6xl mx-auto space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-extrabold text-brand-dark uppercase tracking-widest">Relevance Comparison</p>
              <h2 className="text-3xl md:text-4xl font-black text-neutral-charcoal tracking-tight">
                Why literal keyword filters miss intent
              </h2>
              <p className="text-base text-neutral-mediumgray font-medium leading-relaxed">
                When shoppers describe price and purpose in natural language, SQL substring queries miss valid products.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6 flex flex-col justify-between">
                <div className="space-y-5">
                  <div className="flex justify-between items-center pb-4 border-b border-slate-100">
                    <span className="text-xs font-extrabold text-neutral-charcoal uppercase tracking-wider">Keyword Matching</span>
                    <span className="text-[11px] font-bold text-neutral-darkgray bg-slate-100 px-2.5 py-0.5 rounded">Legacy SQL</span>
                  </div>
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-neutral-mediumgray">Query</span>
                    <span className="font-mono font-bold text-neutral-charcoal">"cheap running shoes"</span>
                  </div>
                  <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-800 font-semibold space-y-2">
                    <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> Exact token 'cheap' not present in product titles</div>
                    <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> No semantic vector similarity or price intent extraction</div>
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center text-xs text-neutral-darkgray font-semibold">
                  <span className="inline-flex items-center justify-center gap-2"><XCircle className="h-4 w-4 text-red-600" aria-hidden="true" /> 0 matching products returned</span>
                </div>
              </div>

              <div className="bg-white border border-slate-300 rounded-2xl p-6 md:p-8 space-y-6 flex flex-col justify-between shadow-sm">
                <div className="space-y-5">
                  <div className="flex justify-between items-center pb-4 border-b border-slate-100">
                    <span className="text-xs font-extrabold text-brand-dark uppercase tracking-wider">Velt Semantic Engine</span>
                    <span className="text-[11px] font-bold text-brand-dark bg-brand/10 px-2.5 py-0.5 rounded">Vector + Filters</span>
                  </div>
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-neutral-mediumgray">Query</span>
                    <span className="font-mono font-bold text-neutral-charcoal">"cheap running shoes"</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2 font-semibold text-neutral-darkgray">
                    <div className="flex items-center gap-2 text-neutral-charcoal"><Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" /> Semantic match: footwear &amp; running intent</div>
                    <div className="flex items-center gap-2 text-neutral-charcoal"><Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" /> Derived filter: price upper bound applied</div>
                    <div className="flex items-center gap-2 text-neutral-charcoal"><Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" /> Ranked by cosine similarity &amp; lexical overlap</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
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
        <section id="demo" className="py-20 px-6 bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-extrabold text-brand-dark uppercase tracking-widest">Interactive Playground</p>
              <h2 className="text-3xl md:text-4xl font-black text-neutral-charcoal tracking-tight">
                Test the live semantic parser
              </h2>
              <p className="text-base text-neutral-mediumgray font-medium leading-relaxed">
                Enter any shopper query. Requests hit the live semantic search endpoint and apply extracted price and stock constraints.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 md:p-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-5 space-y-6">
                  <div className="space-y-2">
                    <label htmlFor="playground-query" className="text-xs font-extrabold text-neutral-charcoal uppercase tracking-wider block">
                      Customer Search Query
                    </label>
                    <input
                      id="playground-query"
                      type="text"
                      value={playgroundQuery}
                      onChange={(e) => setPlaygroundQuery(e.target.value)}
                      className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-neutral-charcoal focus:outline-none focus:border-brand focus:ring-4 focus:ring-brand/10 transition-all"
                      placeholder="Type a custom shopping query..."
                    />
                  </div>

                  <div className="space-y-2.5">
                    <span className="text-xs font-extrabold text-neutral-mediumgray uppercase tracking-wider block">Query Presets</span>
                    <div className="space-y-2">
                      {(Object.keys(PRESET_QUERIES) as Array<keyof typeof PRESET_QUERIES>).map((key) => {
                        const q = PRESET_QUERIES[key];
                        const isSelected = playgroundQuery === q;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setPlaygroundQuery(q)}
                            className={`w-full text-left px-4 py-3 rounded-xl border text-xs font-bold transition-colors flex items-center justify-between cursor-pointer ${
                              isSelected
                                ? 'border-brand bg-brand/10 text-brand-dark'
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
                    <h3 className="text-xs font-bold text-neutral-charcoal uppercase tracking-wider">
                      Live Query Execution
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                      <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                        <div className="text-[10px] font-bold text-neutral-mediumgray uppercase">Search Mode</div>
                        <div className="text-xs font-black text-neutral-charcoal mt-1">Semantic</div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                        <div className="text-[10px] font-bold text-neutral-mediumgray uppercase">Min Price</div>
                        <div className="text-xs font-black text-neutral-charcoal mt-1">
                          {liveDemo?.applied_filters.price_min !== undefined ? `$${liveDemo.applied_filters.price_min}` : 'Any'}
                        </div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                        <div className="text-[10px] font-bold text-neutral-mediumgray uppercase">Max Price</div>
                        <div className="text-xs font-black text-neutral-charcoal mt-1">
                          {liveDemo?.applied_filters.price_max !== undefined ? `$${liveDemo.applied_filters.price_max}` : 'Any'}
                        </div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                        <div className="text-[10px] font-bold text-neutral-mediumgray uppercase">Results</div>
                        <div className="text-xs font-black text-neutral-charcoal mt-1">
                          {demoLoading ? 'Searching…' : (liveDemo?.products.length ?? 0)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-neutral-charcoal uppercase tracking-wider">
                      Matching Catalog Products
                    </h3>

                    {demoLoading && !liveDemo ? (
                      <div className="text-center py-10 bg-slate-50 border border-slate-200 rounded-xl">
                        <p className="text-xs text-neutral-mediumgray font-semibold">Running a live semantic search…</p>
                      </div>
                    ) : demoError ? (
                      <div className="text-center py-10 bg-red-50 border border-red-200 rounded-xl px-4">
                        <p className="text-xs text-red-700 font-semibold">{demoError}</p>
                      </div>
                    ) : liveDemo && liveDemo.products.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {liveDemo.products.map((prod) => (
                          <div key={prod.id} className="border border-slate-200 rounded-xl p-4 bg-slate-50 flex flex-col justify-between">
                            <div>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-white border border-slate-200 text-neutral-darkgray font-semibold">
                                {prod.category}
                              </span>
                              <h4 className="font-bold text-xs text-neutral-charcoal mt-2 line-clamp-2">{prod.title}</h4>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between gap-2 tabular-nums">
                              <span className="text-xs font-black text-neutral-charcoal">${prod.price.toFixed(2)}</span>
                              <span className="text-[10px] font-bold text-brand-dark whitespace-nowrap">
                                {Math.max(0, Math.min(100, Math.round(prod.score * 100)))}% match
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-10 bg-slate-50 border border-dashed border-slate-300 rounded-xl">
                        <p className="text-xs text-neutral-mediumgray font-semibold">No products matched this request and its constraints.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Widget Integration Snippet */}
        <section id="sdk" className="py-20 px-6 bg-slate-50 border-b border-slate-200">
          <div className="max-w-4xl mx-auto space-y-10">
            <div className="space-y-3">
              <p className="text-xs font-extrabold text-brand-dark uppercase tracking-widest">Widget SDK</p>
              <h2 className="text-3xl md:text-4xl font-black text-neutral-charcoal tracking-tight">
                Embed in one script tag
              </h2>
              <p className="text-base text-neutral-mediumgray font-medium leading-relaxed">
                Include the storefront script with your store ID, API URL, and public widget token—or instantiate <code className="font-mono text-xs text-slate-900 bg-slate-200 px-1.5 py-0.5 rounded">SmartSearchWidget</code> programmatically.
              </p>
            </div>

            <div className="bg-slate-950 rounded-2xl border border-slate-800 p-6 md:p-8 text-white space-y-5">
              <div className="flex justify-between items-center border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2">
                  <Code className="w-4 h-4 text-brand-light" aria-hidden="true" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Storefront Embed Script</span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg text-xs font-bold text-slate-200 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy Snippet
                    </>
                  )}
                </button>
              </div>

              <pre className="p-4 rounded-xl bg-black/50 border border-slate-800 font-mono text-xs text-brand-light select-all overflow-x-auto leading-relaxed">
                {widgetEmbedSnippet}
              </pre>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-800 text-slate-400 text-xs">
                <div>
                  <h3 className="font-bold text-white mb-1">Zero Dependencies</h3>
                  <p className="text-[11px] leading-relaxed">Plain vanilla JS bundle works across Shopify, static HTML, React, and Vue.</p>
                </div>
                <div>
                  <h3 className="font-bold text-white mb-1">Scoped Widget Token</h3>
                  <p className="text-[11px] leading-relaxed">Public token restricts access to search, autocomplete, and widget config.</p>
                </div>
                <div>
                  <h3 className="font-bold text-white mb-1">Headless JSON API</h3>
                  <p className="text-[11px] leading-relaxed">Query vector endpoints directly from your own backend with private API keys.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 6: Private Beta Access */}
        <section id="access" className="py-20 px-6 bg-white border-b border-slate-200">
          <div className="max-w-4xl mx-auto">
            <div className="border border-slate-200 rounded-2xl p-8 md:p-12 bg-slate-50 space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-extrabold text-brand-dark uppercase tracking-widest">Private Beta</p>
                <h2 className="text-3xl md:text-4xl font-black text-neutral-charcoal tracking-tight">
                  Test Velt with your own catalog
                </h2>
                <p className="text-base text-neutral-darkgray font-medium leading-relaxed max-w-2xl">
                  Velt is currently offered as an invite-only private beta. Pricing, catalog limits, and service commitments will be published after production usage and reliability are measured.
                </p>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm font-semibold text-neutral-darkgray">
                <li className="flex items-start gap-2"><Check className="w-4 h-4 text-brand-dark mt-0.5 shrink-0" aria-hidden="true" /> Shopify, CSV, and JSON catalog ingestion</li>
                <li className="flex items-start gap-2"><Check className="w-4 h-4 text-brand-dark mt-0.5 shrink-0" aria-hidden="true" /> Semantic search with catalog constraints</li>
                <li className="flex items-start gap-2"><Check className="w-4 h-4 text-brand-dark mt-0.5 shrink-0" aria-hidden="true" /> Configurable storefront search widget</li>
                <li className="flex items-start gap-2"><Check className="w-4 h-4 text-brand-dark mt-0.5 shrink-0" aria-hidden="true" /> Query, click, and zero-result analytics</li>
              </ul>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleLaunchApp}
                  className="inline-flex items-center justify-center gap-2 bg-brand hover:bg-brand-dark px-6 py-3 rounded-xl text-sm font-bold text-white transition-colors cursor-pointer"
                >
                  Redeem Beta Invite <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 7: FAQ */}
        <section id="faq" className="py-20 px-6 bg-slate-50 border-b border-slate-200">
          <div className="max-w-4xl mx-auto space-y-10">
            <div className="space-y-3">
              <p className="text-xs font-extrabold text-brand-dark uppercase tracking-widest">Frequently Asked Questions</p>
              <h2 className="text-3xl md:text-4xl font-black text-neutral-charcoal tracking-tight">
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
                      className="flex justify-between items-center w-full text-left font-bold text-base text-neutral-charcoal hover:text-brand-dark transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-md cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      {isOpen ? (
                        <ChevronUp className="w-5 h-5 text-neutral-mediumgray shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-neutral-mediumgray shrink-0" aria-hidden="true" />
                      )}
                    </button>

                    <div id={panelId} hidden={!isOpen} className="mt-3">
                      <p className="text-sm text-neutral-darkgray leading-relaxed font-medium">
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
        <section className="py-24 px-6 bg-neutral-charcoal text-center">
          <div className="max-w-3xl mx-auto space-y-6">
            <h2 className="font-sans text-3xl md:text-5xl font-extrabold leading-tight text-white">
              Upgrade your store search relevance today
            </h2>
            <p className="text-base md:text-lg text-slate-300 max-w-xl mx-auto font-medium">
              Connect a catalog, let Velt index it, and add semantic product discovery to your storefront.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleLaunchApp}
                className="inline-flex items-center gap-2.5 bg-white hover:bg-slate-100 text-neutral-charcoal font-bold text-sm px-7 py-3.5 rounded-xl transition-colors cursor-pointer"
              >
                Start Building Free
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-14 text-neutral-mediumgray">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-8 pb-10 border-b border-slate-200">
            <div className="col-span-2 space-y-3">
              <Link className="font-sans text-lg font-bold tracking-tight text-neutral-charcoal flex items-center gap-2" to="/">
                <VeltLogo className="h-6 w-6 shrink-0" />
                <span className="font-extrabold">Velt</span>
              </Link>
              <p className="text-xs font-medium text-neutral-mediumgray max-w-sm leading-relaxed">
                Semantic search infrastructure for modern storefronts. Connect your catalog, deploy the widget, and measure real search performance.
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-extrabold text-neutral-charcoal uppercase tracking-wider">Product</h3>
              <ul className="space-y-2 text-xs font-semibold">
                <li><a className="hover:text-brand-dark" href="#product">Architecture</a></li>
                <li><a className="hover:text-brand-dark" href="#features">Catalog Pipeline</a></li>
                <li><a className="hover:text-brand-dark" href="#demo">Live Search</a></li>
                <li><a className="hover:text-brand-dark" href="#access">Beta Access</a></li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-extrabold text-neutral-charcoal uppercase tracking-wider">Catalog Sources</h3>
              <ul className="space-y-2 text-xs font-semibold">
                <li>Shopify stores</li>
                <li>CSV uploads</li>
                <li>JSON uploads</li>
                <li>Product API</li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-extrabold text-neutral-charcoal uppercase tracking-wider">Developers</h3>
              <ul className="space-y-2 text-xs font-semibold">
                <li><a className="hover:text-brand-dark inline-flex items-center gap-1" href={getApiDocsUrl()} target="_blank" rel="noreferrer">API Documentation <ExternalLink className="w-3 h-3" aria-hidden="true" /></a></li>
                <li><a className="hover:text-brand-dark" href="#sdk">Widget setup</a></li>
                <li><a className="hover:text-brand-dark" href="#demo">Live API demo</a></li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-extrabold text-neutral-charcoal uppercase tracking-wider">Policies</h3>
              <ul className="space-y-2 text-xs font-semibold">
                <li><Link className="hover:text-brand-dark" to="/privacy">Privacy Policy</Link></li>
                <li><Link className="hover:text-brand-dark" to="/terms">Terms of Service</Link></li>
                <li><Link className="hover:text-brand-dark" to="/data-retention">Data Retention</Link></li>
                <li><Link className="hover:text-brand-dark" to="/support">Support &amp; Incidents</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs font-semibold">
            <span>&copy; {new Date().getFullYear()} Velt AI. Built for semantic product discovery.</span>
            <a className="hover:text-brand-dark" href="mailto:support@velt.ai">support@velt.ai</a>
          </div>
        </div>
      </footer>
    </div>
  );
};
