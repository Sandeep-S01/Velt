import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { Layout } from '../../components/Layout';
import { 
  Plus, 
  Store, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  HelpCircle,
  ArrowRight,
  Clock,
  Trash2,
  Sliders,
  Activity
} from 'lucide-react';

interface StoreAnalyticsSummary {
  period_days?: number;
  total_searches?: number;
  average_latency_ms?: number;
  daily_searches?: Array<{ date: string; searches: number }>;
}

export interface StoreModel {
  id: string;
  widget_token: string;
  name: string;
  platform: string;
  platform_store_id?: string;
  platform_domain?: string;
  is_active: boolean;
  sync_frequency_hours: number;
  last_sync_at?: string;
  index_status?: string; // pending, indexing, ready, error
  index_progress_percent?: number;
  total_product_count?: number;
  indexed_product_count?: number;
  widget_config?: Partial<{
    theme: string;
    primary_color: string;
    position: string;
    border_radius: 'sm' | 'md' | 'lg';
    placeholder_text: string;
    show_price: boolean;
    enable_autocomplete: boolean;
  }>;
  search_config?: Partial<{
    min_score_threshold: number;
    exclude_out_of_stock: boolean;
  }>;
}

export const StoreList: React.FC = () => {
  const [stores, setStores] = useState<StoreModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [newStorePlatform, setNewStorePlatform] = useState('custom');
  const [shopDomain, setShopDomain] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [overviewMetrics, setOverviewMetrics] = useState<{
    searchesToday: number;
    averageLatencyMs: number | null;
  }>({ searchesToday: 0, averageLatencyMs: null });

  const fetchStores = async () => {
    try {
      const data = await api.get<StoreModel[]>('/stores/');
      setStores(data);
      const analytics = await Promise.allSettled(
        data.map((store) => api.get<StoreAnalyticsSummary>(`/analytics/${store.id}?days=7`))
      );
      const today = new Date().toISOString().slice(0, 10);
      let searchesToday = 0;
      let latencyTotal = 0;
      let measuredSearches = 0;
      analytics.forEach((result) => {
        if (result.status !== 'fulfilled') return;
        const summary = result.value;
        const dailySearches = Array.isArray(summary?.daily_searches) ? summary.daily_searches : [];
        const totalSearches = Number.isFinite(summary?.total_searches) ? summary.total_searches! : 0;
        const averageLatencyMs = Number.isFinite(summary?.average_latency_ms)
          ? summary.average_latency_ms!
          : 0;

        searchesToday += dailySearches.find((point) => point.date === today)?.searches || 0;
        latencyTotal += averageLatencyMs * totalSearches;
        measuredSearches += totalSearches;
      });
      setOverviewMetrics({
        searchesToday,
        averageLatencyMs: measuredSearches > 0 ? latencyTotal / measuredSearches : null,
      });
    } catch (err: any) {
      setError(err.message || 'Failed to load stores');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStores();
  }, []);

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newStorePlatform === 'shopify' && !shopDomain.trim()) return;
    if (newStorePlatform !== 'shopify' && !newStoreName.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      if (newStorePlatform === 'shopify') {
        const result = await api.post<{ authorization_url: string }>('/shopify/authorize-url', {
          shop: shopDomain.trim(),
        });
        window.location.assign(result.authorization_url);
        return;
      }

      const newStore = await api.post<StoreModel>('/stores/', {
        name: newStoreName,
        platform: newStorePlatform,
        is_active: true,
        sync_frequency_hours: 24,
      });

      setStores((prev) => [newStore, ...prev]);
      setIsModalOpen(false);
      setNewStoreName('');
      setShopDomain('');
      setNewStorePlatform('custom');
    } catch (err: any) {
      setError(err.message || 'Failed to create store');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStore = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This permanently removes all product indexes and API keys.`)) {
      return;
    }
    
    try {
      await api.delete(`/stores/${id}`);
      setStores((prev) => prev.filter((s) => s.id !== id));
    } catch (err: any) {
      alert(err.message || 'Failed to delete store');
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'ready':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
            <CheckCircle2 className="w-3 h-3" /> Ready
          </span>
        );
      case 'indexing':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-secondary-container/70 text-brand-dark border border-brand/20">
            <RefreshCw className="w-3 h-3 animate-spin" /> Indexing
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200">
            <AlertTriangle className="w-3 h-3" /> Error
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-50 text-neutral-darkgray border border-slate-200">
            <HelpCircle className="w-3 h-3" /> Pending
          </span>
        );
    }
  };

  // Aggregate Metrics Calculations
  const totalStores = stores.length;
  const totalProducts = stores.reduce((acc, s) => acc + (s.indexed_product_count || 0), 0);

  return (
    <Layout stores={stores}>
      <div className="max-w-7xl mx-auto space-y-8 animate-fade-in">
        
        {/* Header Block */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-[-0.02em] text-neutral-charcoal">My stores</h1>
            <p className="text-sm text-neutral-mediumgray mt-1">Connect catalogs and configure semantic search widgets for your storefronts</p>
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-brand hover:bg-brand-dark text-white text-sm font-semibold rounded-xl transition-[background-color,transform] duration-150 active:scale-[0.97] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add store
          </button>
        </div>

        {/* Global Summary Statistics Row */}
        {stores.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <div className="text-xs font-medium text-neutral-mediumgray">Total stores</div>
              <div className="text-2xl font-semibold tabular-nums text-neutral-charcoal">{totalStores}</div>
              <span className="text-xs text-brand font-medium block">Connected workspaces</span>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <div className="text-xs font-medium text-neutral-mediumgray">Indexed products</div>
              <div className="text-2xl font-semibold tabular-nums text-neutral-charcoal">{totalProducts.toLocaleString()}</div>
              <span className="text-xs text-green-700 font-medium block">Sync status complete</span>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <div className="text-xs font-medium text-neutral-mediumgray">Searches today</div>
              <div className="text-2xl font-semibold tabular-nums text-neutral-charcoal">{overviewMetrics.searchesToday.toLocaleString()}</div>
              <span className="text-xs text-neutral-mediumgray font-medium flex items-center gap-1">
                <Activity className="w-3.5 h-3.5" /> Measured widget traffic
              </span>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <div className="text-xs font-medium text-neutral-mediumgray">Average response</div>
              <div className="text-2xl font-semibold tabular-nums text-neutral-charcoal">
                {overviewMetrics.averageLatencyMs === null ? '--' : `${Math.round(overviewMetrics.averageLatencyMs)}ms`}
              </div>
              <span className="text-xs text-neutral-mediumgray font-medium block">Vector search latency</span>
            </div>
          </div>
        )}

        {/* Loading and Empty State Panels */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <div className="h-6 w-1/3 bg-slate-100 rounded"></div>
                <div className="h-4 w-3/4 bg-slate-100 rounded"></div>
                <div className="h-10 bg-slate-50 rounded mt-6"></div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="bg-red-50 border border-red-200 rounded-2xl p-5 flex gap-3 text-red-700 font-medium">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : stores.length === 0 ? (
          <div className="text-center py-20 bg-white border border-dashed border-slate-300 rounded-2xl p-8 max-w-2xl mx-auto space-y-6">
            <div className="w-16 h-16 bg-secondary-container/60 text-brand rounded-2xl flex items-center justify-center mx-auto border border-brand/15">
              <Store className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-neutral-charcoal">Connect your first store</h2>
              <p className="text-sm text-neutral-mediumgray mt-2 max-w-sm mx-auto">
                Connect a Shopify store or upload a CSV or JSON catalog to start searching semantically.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setNewStorePlatform('shopify');
                  setIsModalOpen(true);
                }}
                className="px-5 py-2.5 bg-brand hover:bg-brand-dark text-white font-semibold text-sm rounded-xl transition-[background-color,transform] duration-150 active:scale-[0.97] cursor-pointer"
              >
                Connect Shopify store
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewStorePlatform('custom');
                  setIsModalOpen(true);
                }}
                className="px-5 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-neutral-charcoal font-semibold text-sm rounded-xl transition-[background-color,transform] duration-150 active:scale-[0.97] cursor-pointer"
              >
                Upload CSV / custom ingestion
              </button>
            </div>
          </div>
        ) : (
          /* Cards Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stores.map((store) => (
              <div
                key={store.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-slate-300 transition-[border-color,box-shadow] duration-150 flex flex-col justify-between"
              >
                <div className="p-6 space-y-5">
                  {/* Status header */}
                  <div className="flex justify-between items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-xs font-medium capitalize text-neutral-darkgray">
                      {store.platform} ingestion
                    </span>
                    {getStatusBadge(store.index_status)}
                  </div>

                  {/* Info Header */}
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 shrink-0 rounded-xl bg-neutral-charcoal flex items-center justify-center text-white font-semibold text-sm">
                      {store.name[0].toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <h2 className="text-lg font-semibold text-neutral-charcoal truncate">{store.name}</h2>
                      <p className="text-xs text-neutral-mediumgray font-mono truncate">{store.id}</p>
                    </div>
                  </div>

                  {/* Sync status parameters */}
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-mediumgray font-medium">Indexed catalog:</span>
                      <span className="font-semibold tabular-nums text-neutral-charcoal">
                        {store.indexed_product_count || 0} / {store.total_product_count || 0} items
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-mediumgray font-medium">Sync period:</span>
                      <span className="font-semibold tabular-nums text-neutral-charcoal flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-neutral-mediumgray" />
                        {store.sync_frequency_hours === 1 ? 'Every hour' : `Every ${store.sync_frequency_hours} hours`}
                      </span>
                    </div>

                    {store.index_status === 'indexing' && store.index_progress_percent !== undefined && (
                      <div className="pt-2">
                        <div className="flex justify-between text-xs font-medium text-brand mb-1.5 tabular-nums">
                          <span>Vector indexing…</span>
                          <span>{store.index_progress_percent}%</span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="w-full origin-left bg-brand h-1.5 rounded-full transition-transform duration-300 ease-out"
                            style={{ transform: `scaleX(${Math.max(0, Math.min(100, store.index_progress_percent)) / 100})` }}
                          ></div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Controls */}
                <div className="bg-slate-50/70 px-6 py-4 border-t border-slate-200/80 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handleDeleteStore(store.id, store.name)}
                    className="p-2 border border-slate-200 hover:border-red-200 hover:bg-red-50 text-neutral-mediumgray hover:text-red-700 rounded-xl transition-colors duration-150 cursor-pointer"
                    title="Remove storefront"
                    aria-label={`Remove ${store.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-3">
                    <Link
                      to={`/stores/${store.id}/settings`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 hover:border-slate-300 bg-white rounded-xl text-xs font-medium text-neutral-darkgray transition-colors duration-150"
                    >
                      <Sliders className="w-3.5 h-3.5 text-neutral-mediumgray" /> Design
                    </Link>
                    <Link
                      to={`/stores/${store.id}`}
                      className="inline-flex items-center gap-1 px-3 py-2 bg-brand hover:bg-brand-dark text-white rounded-xl text-xs font-semibold transition-colors duration-150"
                    >
                      Console <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Connect Store Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-neutral-charcoal/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="connect-store-title"
              className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden overscroll-contain animate-slide-up"
            >

              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
                <Store className="w-5 h-5 text-brand" />
                <h2 id="connect-store-title" className="font-semibold text-neutral-charcoal text-base">Connect new storefront</h2>
              </div>

              <form onSubmit={handleCreateStore} className="p-6 space-y-5">
                {newStorePlatform !== 'shopify' && (
                <div>
                  <label htmlFor="new-store-name" className="block text-xs font-medium text-neutral-darkgray mb-2">
                    Store name
                  </label>
                  <input
                    id="new-store-name"
                    type="text"
                    required
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)}
                    className="block w-full px-4 py-3 bg-white border border-slate-300 rounded-xl text-neutral-charcoal text-base sm:text-sm font-medium focus:outline-none focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand transition-[border-color,box-shadow] duration-150"
                    placeholder="e.g. Gems and Ornaments"
                  />
                </div>
                )}

                <div>
                  <label htmlFor="new-store-platform" className="block text-xs font-medium text-neutral-darkgray mb-2">
                    E-commerce platform
                  </label>
                  <select
                    id="new-store-platform"
                    value={newStorePlatform}
                    onChange={(e) => setNewStorePlatform(e.target.value)}
                    className="block w-full px-4 py-3 bg-white border border-slate-300 rounded-xl text-neutral-charcoal text-base sm:text-sm font-medium focus:outline-none focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand transition-[border-color,box-shadow] duration-150 cursor-pointer"
                  >
                    <option value="custom">Custom ingestion (CSV / JSON API)</option>
                    <option value="shopify">Shopify integration</option>
                    <option value="woocommerce" disabled>WooCommerce (Coming soon)</option>
                  </select>
                </div>

                {newStorePlatform === 'shopify' && (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="shopify-store-domain" className="block text-xs font-medium text-neutral-darkgray mb-2">
                        Shopify store domain
                      </label>
                      <input
                        id="shopify-store-domain"
                        type="text"
                        required
                        value={shopDomain}
                        onChange={(e) => setShopDomain(e.target.value)}
                        className="block w-full px-4 py-3 bg-white border border-slate-300 rounded-xl text-neutral-charcoal text-base sm:text-sm font-medium focus:outline-none focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand transition-[border-color,box-shadow] duration-150"
                        placeholder="your-store.myshopify.com"
                        autoComplete="url"
                      />
                    </div>
                    <div className="p-3 bg-secondary-container/60 border border-brand/15 text-xs font-medium text-brand-dark rounded-xl leading-relaxed">
                      You will continue to Shopify to approve read-only product and inventory access. Catalog indexing starts automatically after approval.
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-medium text-neutral-darkgray transition-colors duration-150 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 bg-brand text-white font-semibold rounded-xl hover:bg-brand-dark transition-[background-color,transform] duration-150 enabled:active:scale-[0.97] cursor-pointer flex items-center gap-2 disabled:opacity-50 text-xs"
                  >
                    {submitting
                      ? (newStorePlatform === 'shopify' ? 'Opening Shopify…' : 'Registering…')
                      : (newStorePlatform === 'shopify' ? 'Continue to Shopify' : 'Register store')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};
