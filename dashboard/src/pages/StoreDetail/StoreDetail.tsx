import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, API_BASE_URL, WIDGET_SCRIPT_URL } from '../../lib/api';

import { Layout } from '../../components/Layout';
import type { StoreModel } from '../Stores/StoreList';
import { 
  UploadCloud, FileSpreadsheet, RefreshCw, Key, 
  Database, ShieldCheck, AlertCircle, ListChecks, ShoppingBag,
  Code, Copy, Check, Eye, EyeOff, Search, 
  ChevronRight, ArrowLeft, ArrowUpRight, Package
} from 'lucide-react';

interface ProductModel {
  id: string;
  title: string;
  price?: number;
  category?: string;
  brand?: string;
  image_url?: string;
  inventory_count: number;
}

interface APIKeyModel {
  id: number;
  key?: string;
  key_prefix: string;
  name: string;
  is_active: boolean;
  created_at: string;
  last_used_at?: string;
}

interface WidgetSearchResult {
  id: string;
  title: string;
  score: number;
  product_url?: string;
}

type TabType = 'html' | 'react' | 'vue' | 'api';

export const StoreDetail: React.FC = () => {
  const { storeId } = useParams<{ storeId: string }>();
  
  // States
  const [store, setStore] = useState<StoreModel | null>(null);
  const [stores, setStores] = useState<StoreModel[]>([]);
  const [products, setProducts] = useState<ProductModel[]>([]);
  const [apiKeys, setApiKeys] = useState<APIKeyModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [keysLoading, setKeysLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // File Upload State
  const [dragActive, setDragActive] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);


  // UX Interactive States
  const [activeSnippetTab, setActiveSnippetTab] = useState<TabType>('html');
  const [envMode, setEnvMode] = useState<'production' | 'development'>('production');
  const [showApiKey, setShowApiKey] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [syncing, setSyncing] = useState(false);
  const [testQuery, setTestQuery] = useState('');
  const [testResults, setTestResults] = useState<WidgetSearchResult[]>([]);
  const [testLoading, setTestLoading] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);

  const fetchStoreData = useCallback(async () => {
    if (!storeId) return;
    try {
      const data = await api.get<StoreModel>(`/stores/${storeId}`);
      setStore(data);
      return data;
    } catch (err: any) {
      setError(err.message || 'Failed to load store data');
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  const fetchStores = useCallback(async () => {
    try {
      const data = await api.get<StoreModel[]>('/stores/');
      setStores(data);
    } catch (err) {
      console.error('Failed to load stores list', err);
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    if (!storeId) return;
    try {
      setProductsLoading(true);
      const data = await api.get<ProductModel[]>(`/products/store/${storeId}`);
      setProducts(data);
    } catch (err: any) {
      console.error('Failed to load products', err);
    } finally {
      setProductsLoading(false);
    }
  }, [storeId]);

  const fetchApiKeys = useCallback(async () => {
    if (!storeId) return;
    try {
      setKeysLoading(true);
      const data = await api.get<APIKeyModel[]>(`/stores/${storeId}/keys`);
      setApiKeys(data);
    } catch (err: any) {
      console.error('Failed to load API keys', err);
    } finally {
      setKeysLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    if (storeId) {
      fetchStoreData();
      fetchProducts();
      fetchApiKeys();
      fetchStores();
    }
  }, [fetchApiKeys, fetchProducts, fetchStoreData, fetchStores, storeId]);

  useEffect(() => {
    if (
      !storeId ||
      store?.platform !== 'shopify' ||
      !store.platform_domain ||
      !['pending', 'indexing'].includes(store.index_status || '')
    ) {
      return;
    }

    const intervalId = window.setInterval(async () => {
      const updatedStore = await fetchStoreData();
      if (updatedStore?.index_status === 'ready') {
        await fetchProducts();
      }
    }, 3000);

    return () => window.clearInterval(intervalId);
  }, [fetchProducts, fetchStoreData, store?.index_status, store?.platform, store?.platform_domain, storeId]);

  const handleSyncNow = async () => {
    if (!storeId) return;
    setSyncing(true);
    setError(null);
    try {
      await api.post(`/stores/${storeId}/sync`);
      setStore((current) => current ? {
        ...current,
        index_status: 'pending',
        index_progress_percent: 0,
      } : current);
      await fetchStoreData();
    } catch (err: any) {
      setError(err.message || 'Failed to start catalog sync');
    } finally {
      setSyncing(false);
    }
  };

  const handleTestSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !testQuery.trim()) return;
    setTestLoading(true);
    setTestError(null);
    try {
      const results = await api.post<WidgetSearchResult[]>('/widget/preview/search', {
        store_id: store.id,
        query: testQuery.trim(),
        limit: 3,
      });
      setTestResults(results);
    } catch (err: any) {
      setTestResults([]);
      setTestError(err.message || 'Live widget search failed');
    } finally {
      setTestLoading(false);
    }
  };

  // Drag & Drop Handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.size > 10 * 1024 * 1024) {
        setUploadError('File size exceeds the 10MB limit.');
        return;
      }
      if (file.name.endsWith('.csv') || file.name.endsWith('.json')) {
        setUploadFile(file);
        setUploadError(null);
        setUploadSuccess(false);
      } else {
        setUploadError('Only CSV or JSON files are supported.');
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 10 * 1024 * 1024) {
        setUploadError('File size exceeds the 10MB limit.');
        return;
      }
      setUploadFile(file);
      setUploadError(null);
      setUploadSuccess(false);
    }
  };

  const handleUploadSubmit = async () => {
    if (!uploadFile || !storeId) return;
    setUploading(true);
    setUploadError(null);
    setUploadSuccess(false);

    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('store_id', storeId);

    try {
      await api.post('/upload/dashboard', formData);
      setUploadSuccess(true);
      setUploadFile(null);
      
      // Force reload store metadata & products
      fetchStoreData();
      setTimeout(fetchProducts, 4000);
    } catch (err: any) {
      setUploadError(err.message || 'File upload failed');
    } finally {
      setUploading(false);
    }
  };

  const triggerCopy = (text: string, identifier: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(identifier);
    setTimeout(() => setCopiedText(null), 2000);
  };

  if (loading) {
    return (
      <Layout stores={stores} selectedStoreId={storeId}>
        <div className="flex flex-col items-center justify-center py-32 space-y-4">
          <RefreshCw className="w-8 h-8 animate-spin text-brand" />
          <h2 className="text-sm font-semibold text-neutral-mediumgray">Loading workspace details...</h2>
        </div>
      </Layout>
    );
  }

  if (error || !store) {
    return (
      <Layout stores={stores} selectedStoreId={storeId}>
        <div className="max-w-md mx-auto mt-12 bg-white border border-red-100 rounded-3xl p-8 text-center shadow-lg">
          <div className="w-12 h-12 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-neutral-charcoal mb-2">Failed to load Storefront</h2>
          <p className="text-xs text-neutral-mediumgray mb-6">{error || 'The requested storefront could not be located.'}</p>
          <Link to="/stores" className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-xl transition-all">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to My Stores
          </Link>
        </div>
      </Layout>
    );
  }

  // Code Snippet generation templates
  const primaryApiKey = 'ss_live_REPLACE_WITH_NEW_KEY';
  const getEmbedCode = (tab: TabType) => {
    const cleanStoreId = store.id;
    const widgetToken = store.widget_token;
    const apiV1Base = API_BASE_URL;
    
    switch(tab) {
      case 'html':
        return `<!-- Place this snippet inside your website's header or footer HTML -->
<!-- 1. Include the search widget script -->
<script src="${WIDGET_SCRIPT_URL}" id="ss-widget-script"></script>

<!-- 2. Initialize the widget with your credentials -->
<script>
  window.addEventListener('load', () => {
    window.ssWidgetInstance = new window.SmartSearchWidget(
      "${cleanStoreId}",
      "${apiV1Base}",
      "${widgetToken}"
    );
  });
</script>`;
      case 'react':
        return `// Velt Search overlay drop-in React Component
import { useEffect } from 'react';

export function VeltSearchWidget() {
  useEffect(() => {
    const script = document.createElement('script');
    script.src = "${WIDGET_SCRIPT_URL}";
    script.async = true;
    script.onload = () => {
      window.ssWidgetInstance = new window.SmartSearchWidget('${cleanStoreId}', '${apiV1Base}', '${widgetToken}');
    };
    document.body.appendChild(script);
    
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  return null;
}`;
      case 'vue':
        return `<!-- VeltSearchWidget.vue (Vue 3 Composition API) -->
<template>
  <div id="velt-search-root"></div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue';

let widgetInstance = null;

onMounted(() => {
  const script = document.createElement('script');
  script.src = "${WIDGET_SCRIPT_URL}";
  script.async = true;
  script.onload = () => {
    widgetInstance = new window.SmartSearchWidget('${cleanStoreId}', '${apiV1Base}', '${widgetToken}');
  };
  document.body.appendChild(script);
  
  onUnmounted(() => {
    document.body.removeChild(script);
  });
});
</script>`;
      case 'api':
        return `// Direct fetch lookup using Velt AI Semantic Search Endpoint
const searchCatalog = async (userQuery) => {
  const response = await fetch('${apiV1Base}/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': '${primaryApiKey}'
    },
    body: JSON.stringify({
      query: userQuery,
      limit: 5
    })
  });
  return await response.json();
};`;

      default:
        return '';
    }
  };

  // Filtered Products
  const filteredProducts = products.filter(prod => {
    const matchesSearch = prod.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          prod.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (prod.brand && prod.brand.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = categoryFilter === 'all' || prod.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  // Unique categories list
  const categories = ['all', ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))];

  // Dynamic Onboarding Step Resolution

  const isSyncInProgress = store.index_status === 'indexing';
  const isCatalogReady = store.index_status === 'ready' && (store.indexed_product_count || 0) > 0;
  
  const currentStep = isCatalogReady ? 3 : (isSyncInProgress ? 2 : 1);

  return (
    <Layout stores={stores} selectedStoreId={store.id}>
      <div className="max-w-6xl mx-auto space-y-8 pb-16">
        
        {/* Workspace Title Hero Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <Link
                to="/stores"
                aria-label="Back to my stores"
                className="p-1 text-neutral-mediumgray hover:text-neutral-charcoal transition-colors duration-150"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </Link>
              <span className="px-2 py-0.5 bg-secondary-container/70 border border-brand/15 text-brand-dark text-xs font-medium capitalize rounded-md">
                {store.platform} integration
              </span>
            </div>
            <h1 className="text-2xl font-semibold text-neutral-charcoal tracking-[-0.02em] truncate">{store.name}</h1>
            <p className="text-xs text-neutral-mediumgray">
              Linked platform catalog key: <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs font-mono font-medium text-neutral-charcoal">{store.id}</code>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6 sm:divide-x sm:divide-slate-100">
            {store.platform === 'shopify' && store.platform_domain && (
              <button
                type="button"
                onClick={handleSyncNow}
                disabled={syncing || store.index_status === 'indexing'}
                className="inline-flex items-center gap-2 px-3 py-2 border border-slate-200 bg-white hover:border-brand/40 hover:text-brand rounded-xl text-xs font-medium text-neutral-darkgray transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing || store.index_status === 'indexing' ? 'animate-spin' : ''}`} />
                Sync now
              </button>
            )}
            <div className="sm:px-4 sm:first:pl-0">
              <span className="text-xs font-medium text-neutral-mediumgray block">Vector database size</span>
              <span className="text-2xl font-semibold tabular-nums text-neutral-charcoal mt-0.5 block">
                {store.indexed_product_count || 0} <span className="text-xs font-medium text-neutral-mediumgray">SKUs</span>
              </span>
            </div>
            <div className="sm:pl-6">
              <span className="text-xs font-medium text-neutral-mediumgray block">Catalog status</span>
              <div className="flex items-center gap-2 mt-1">
                <span className={`w-2.5 h-2.5 rounded-full ${
                  store.index_status === 'ready' ? 'bg-green-600' :
                  store.index_status === 'indexing' ? 'bg-brand' :
                  'bg-amber-500'
                }`}></span>
                <span className="text-xs font-semibold text-neutral-charcoal">
                  {store.index_status === 'ready' ? 'Ready' : store.index_status === 'indexing' ? 'Syncing…' : 'Pending sync'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3-Step Visual Onboarding Flow Guide */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-neutral-charcoal mb-6 flex items-center gap-1.5">
            <ListChecks className="w-4 h-4 text-brand" />
            <span>Storefront setup progress</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">

            {/* Step 1: Connect */}
            <div className="flex gap-4 relative z-10">
              <div className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center font-semibold text-xs ${
                currentStep >= 1 ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {currentStep > 1 ? <Check className="w-4 h-4" /> : '1'}
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-neutral-charcoal">Connect storefront</h3>
                <p className="text-xs text-neutral-mediumgray leading-relaxed">
                  Platform integration database linked. Ready for initial upload ingestion.
                </p>
                <span className="inline-flex items-center text-xs font-medium text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded">
                  Connected
                </span>
              </div>
            </div>

            {/* Step 2: Processing */}
            <div className="flex gap-4 relative z-10">
              <div className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center font-semibold text-xs ${
                currentStep >= 2 ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {currentStep > 2 ? <Check className="w-4 h-4" /> : '2'}
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-neutral-charcoal">Compile search index</h3>
                <p className="text-xs text-neutral-mediumgray leading-relaxed">
                  Ingest files to generate semantic vectors &amp; build fast search embeddings.
                </p>
                {isSyncInProgress ? (
                  <span className="inline-flex items-center text-xs font-medium text-brand-dark bg-secondary-container/70 border border-brand/20 px-2 py-0.5 rounded">
                    Vectorizing…
                  </span>
                ) : store.indexed_product_count && store.indexed_product_count > 0 ? (
                  <span className="inline-flex items-center text-xs font-medium text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded">
                    Indexed
                  </span>
                ) : (
                  <span className="inline-flex items-center text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                    Awaiting ingestion
                  </span>
                )}
              </div>
            </div>

            {/* Step 3: Embed */}
            <div className="flex gap-4 relative z-10">
              <div className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center font-semibold text-xs ${
                currentStep === 3 ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                3
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-neutral-charcoal">Embed widgets live</h3>
                <p className="text-xs text-neutral-mediumgray leading-relaxed">
                  Add script bundle or widget builder components to launch search autocomplete on site.
                </p>
                {isCatalogReady ? (
                  <span className="inline-flex items-center text-xs font-medium text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded">
                    Widget ready
                  </span>
                ) : (
                  <span className="inline-flex items-center text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                    Inactive
                  </span>
                )}
              </div>
            </div>

          </div>
        </div>

        {/* Real-time Indexing Progress Banner */}
        {isSyncInProgress && (
          <div className="bg-secondary-container/50 border border-brand/20 rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-charcoal flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-brand" />
                <span>Vector indexing in progress…</span>
              </h3>
              <span className="text-xs font-mono font-semibold tabular-nums text-brand">
                {store.index_progress_percent || 0}% complete
              </span>
            </div>
            <p className="text-xs text-neutral-darkgray leading-relaxed max-w-2xl">
              Velt is converting your product titles, brands, categories, and descriptions into 384-dimension search embeddings. You can leave this page while indexing continues.
            </p>
            <div className="w-full bg-purple-100 rounded-full h-2 overflow-hidden">
              <div
                className="w-full origin-left bg-brand h-full rounded-full transition-transform duration-500 ease-out"
                style={{ transform: `scaleX(${Math.max(0, Math.min(100, store.index_progress_percent || 0)) / 100})` }}
              ></div>
            </div>
            <div className="text-xs text-brand-dark font-medium tabular-nums flex justify-between">
              <span>Status: indexing products</span>
              <span>{store.indexed_product_count || 0} / {store.total_product_count || 0} lines vectorized</span>
            </div>
          </div>
        )}

        {/* Core Layout Split columns */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          
          {/* Main Actions Column */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* CSV/JSON Manual Ingestor */}
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-sm font-bold text-neutral-charcoal flex items-center gap-2">
                  <UploadCloud className="w-4 h-4 text-brand" />
                  <span>Manual Ingestion Feed</span>
                </h3>
                <p className="text-xs text-neutral-mediumgray mt-1 leading-relaxed">
                  Directly ingest store items. Drag and drop a product spreadsheet (CSV or JSON) to quickly load your inventory data.
                </p>
              </div>

              <button
                type="button"
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`w-full border border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors duration-150 flex flex-col items-center justify-center space-y-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  dragActive
                    ? 'border-brand bg-secondary-container/50'
                    : 'border-slate-300 hover:border-brand/50 bg-slate-50/50 hover:bg-slate-50'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".csv,.json"
                  className="hidden"
                  tabIndex={-1}
                />

                <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-neutral-mediumgray">
                  <FileSpreadsheet className="w-5 h-5 text-neutral-mediumgray" />
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold text-neutral-charcoal">
                    {uploadFile ? uploadFile.name : 'Select product feed spreadsheet'}
                  </p>
                  <p className="text-xs text-neutral-mediumgray">
                    Supports .csv or .json formatted datasets up to 10 MB
                  </p>
                </div>
              </button>

              {uploadError && (
                <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                  <span>{uploadError}</span>
                </div>
              )}

              {uploadSuccess && (
                <div role="status" className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs text-green-700 flex gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-green-700" />
                  <span>Catalog uploaded. Indexing has started in the background.</span>
                </div>
              )}

              {uploadFile && (
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setUploadFile(null)}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-200 text-neutral-darkgray hover:bg-slate-50 rounded-xl cursor-pointer transition-colors duration-150"
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    onClick={handleUploadSubmit}
                    disabled={uploading}
                    className="px-4 py-1.5 text-xs font-semibold text-white bg-brand hover:bg-brand-dark rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors duration-150"
                  >
                    {uploading ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Ingesting…
                      </>
                    ) : (
                      'Launch vectors sync'
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Smart Product Catalog List */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-neutral-charcoal flex items-center gap-2">
                    <Database className="w-4 h-4 text-brand" />
                    <span>Product catalog list</span>
                  </h2>
                  <p className="text-xs text-neutral-mediumgray mt-0.5">
                    Previewing vectorized items available for storefront searches.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-neutral-mediumgray" aria-hidden="true" />
                    <input
                      type="text"
                      aria-label="Filter products by title, SKU, or brand"
                      placeholder="Search title, SKU, brand…"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand rounded-xl text-base sm:text-xs text-neutral-charcoal focus:outline-none transition-[border-color,box-shadow] duration-150 w-full sm:w-56"
                    />
                  </div>

                  <select
                    aria-label="Filter by product category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand rounded-xl text-base sm:text-xs text-neutral-charcoal focus:outline-none transition-[border-color,box-shadow] duration-150 cursor-pointer font-medium capitalize"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === 'all' ? 'All categories' : cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {productsLoading ? (
                <div className="p-16 flex flex-col items-center justify-center space-y-2">
                  <RefreshCw className="w-6 h-6 animate-spin text-brand" />
                  <span className="text-xs text-neutral-mediumgray font-medium">Updating indexes table…</span>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="p-16 text-center">
                  <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-sm font-semibold text-neutral-charcoal">No items matched search parameters</h3>
                  <p className="text-xs text-neutral-mediumgray mt-1 leading-relaxed max-w-sm mx-auto">
                    Try altering filters, query inputs, or upload a store dataset to expand search targets.
                  </p>
                </div>
              ) : (
                <div tabIndex={0} role="region" aria-label="Product catalog table" className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100 font-medium text-neutral-mediumgray text-xs">
                        <th className="px-6 py-3">SKU / ID</th>
                        <th className="px-6 py-3">Item</th>
                        <th className="px-6 py-3">Category</th>
                        <th className="px-6 py-3">Brand</th>
                        <th className="px-6 py-3">Status</th>
                        <th className="px-6 py-3 text-right">Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {filteredProducts.slice(0, 15).map((prod) => (
                        <tr key={prod.id} className="hover:bg-slate-50/50 transition-colors duration-150">
                          <td className="px-6 py-4 font-mono font-medium text-xs text-neutral-mediumgray">{prod.id}</td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              {prod.image_url ? (
                                <img src={prod.image_url} alt={prod.title} className="w-8 h-8 rounded-lg border border-slate-100 object-cover shrink-0" />
                              ) : (
                                <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                                  <Package className="h-4 w-4" aria-hidden="true" />
                                </div>
                              )}
                              <span className="font-medium text-neutral-charcoal truncate max-w-[180px]" title={prod.title}>{prod.title}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-medium text-neutral-mediumgray capitalize">{prod.category || '--'}</td>
                          <td className="px-6 py-4 text-neutral-mediumgray">{prod.brand || '--'}</td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
                              <span className="w-1.5 h-1.5 bg-green-600 rounded-full"></span> Indexed
                            </span>
                          </td>
                          <td className="px-6 py-4 font-semibold text-neutral-charcoal text-right">
                            {prod.price !== undefined ? `$${prod.price.toFixed(2)}` : '--'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {filteredProducts.length > 15 && (
                    <div className="p-4 bg-slate-50 border-t border-slate-100 text-center text-xs font-medium text-neutral-mediumgray">
                      Showing top 15 results. {filteredProducts.length} items currently match filters.
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>

          {/* Widgets Integration Right Side Sidebar */}
          <div className="space-y-8">
            
            {/* Copy-Paste Widget Integrator Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 text-white space-y-5 relative overflow-hidden">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold flex items-center gap-1.5 text-slate-100">
                    <Code className="w-4 h-4 text-brand-light" />
                    <span>Widget embed setup</span>
                  </h2>

                  {/* Environment Switcher */}
                  <div className="bg-slate-800 p-0.5 rounded-lg border border-slate-700 flex">
                    <button
                      type="button"
                      onClick={() => setEnvMode('production')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer ${
                        envMode === 'production'
                          ? 'bg-brand text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Prod
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnvMode('development')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer ${
                        envMode === 'development'
                          ? 'bg-brand text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Dev
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Paste the snippet at the bottom of your HTML document before the closing body tag.
                </p>
              </div>

              {/* Snippet Tabs */}
              <div className="border-b border-slate-800 flex gap-3 overflow-x-auto scrollbar-dark">
                {(['html', 'react', 'vue', 'api'] as TabType[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveSnippetTab(tab)}
                    className={`pb-2 px-1 text-xs font-semibold transition-colors duration-150 border-b-2 cursor-pointer ${
                      activeSnippetTab === tab
                        ? 'border-brand-light text-brand-light'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab === 'html' ? 'HTML' : tab === 'api' ? 'API' : tab.charAt(0).toUpperCase() + tab.slice(1)}
                  </button>
                ))}
              </div>

              {/* Code Container */}
              <div className="relative min-w-0 group">
                <button
                  type="button"
                  onClick={() => triggerCopy(getEmbedCode(activeSnippetTab), 'snippet')}
                  className="absolute right-3 top-3 z-10 p-2 bg-slate-800/95 hover:bg-slate-700 rounded-lg text-slate-300 hover:text-white border border-slate-700 transition-colors duration-150 cursor-pointer"
                  aria-label="Copy embed snippet"
                >
                  {copiedText === 'snippet' ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>

                <pre
                  tabIndex={0}
                  role="region"
                  aria-label="Widget embed code"
                  className="bg-slate-950/80 border border-slate-700/80 rounded-xl px-4 pb-4 pt-14 font-mono text-xs text-slate-200 leading-5 overflow-auto scrollbar-dark select-all max-h-72 min-h-48"
                >
                  <code>{getEmbedCode(activeSnippetTab)}</code>
                </pre>
              </div>

              <form onSubmit={handleTestSearch} className="space-y-3 border-t border-slate-800/80 pt-4">
                <div>
                  <label htmlFor="widget-test-query" className="text-xs font-medium text-slate-200">
                    Verify live search
                  </label>
                  <p className="text-xs text-slate-400 mt-1">
                    Uses the same public token and endpoint as the installed widget.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="widget-test-query"
                    type="search"
                    value={testQuery}
                    onChange={(e) => setTestQuery(e.target.value)}
                    placeholder="Try a shopper query"
                    className="min-w-0 flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-base sm:text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-brand-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-light"
                  />
                  <button
                    type="submit"
                    disabled={testLoading || !testQuery.trim()}
                    className="px-4 py-2 bg-brand hover:bg-brand-dark rounded-lg text-xs font-semibold text-white disabled:opacity-50 sm:shrink-0 transition-colors duration-150 cursor-pointer"
                  >
                    {testLoading ? 'Testing…' : 'Run test'}
                  </button>
                </div>
                {testError && <p role="alert" className="text-xs text-red-300">{testError}</p>}
                {!testLoading && testResults.length > 0 && (
                  <div className="space-y-2 tabular-nums">
                    {testResults.map((result) => (
                      <div key={result.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2">
                        <span className="truncate text-xs font-medium text-slate-200">{result.title}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-semibold text-brand-light">{Math.round(result.score * 100)}%</span>
                          {result.product_url && (
                            <a href={result.product_url} target="_blank" rel="noreferrer" aria-label={`Open ${result.title}`}>
                              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 hover:text-white" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {!testLoading && testQuery && !testError && testResults.length === 0 && (
                  <p className="text-xs text-slate-400">No matching products returned.</p>
                )}
              </form>

              <div className="pt-3 flex flex-col sm:flex-row sm:justify-between gap-3 text-xs text-slate-300 border-t border-slate-800/80">
                <Link to={`/stores/${store.id}/settings`} className="flex items-center gap-1 hover:text-white font-medium transition-colors duration-150 text-brand-light">
                  <span>Widget builder settings</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
                <Link to="/docs" className="flex items-center gap-1 hover:text-white font-medium transition-colors duration-150">
                  <span>Open API specs</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>

              </div>
            </div>

            {/* Quick Live API Key Manager */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-neutral-charcoal flex items-center gap-2">
                    <Key className="w-4 h-4 text-brand" />
                    <span>Velt API keys</span>
                  </h2>
                  <p className="text-xs text-neutral-mediumgray mt-0.5">
                    Authorized private connection tokens.
                  </p>
                </div>

                <Link
                  to={`/stores/${store.id}/keys`}
                  className="text-xs font-medium text-brand hover:underline flex items-center gap-0.5 shrink-0"
                >
                  <span>Manage keys</span>
                  <ChevronRight className="w-3 h-3" />
                </Link>
              </div>

              {keysLoading ? (
                <div className="h-10 bg-slate-100 rounded-xl"></div>
              ) : apiKeys.length === 0 ? (
                <div className="text-center py-6 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                  <p className="text-xs text-neutral-mediumgray font-medium">No active API keys created yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {apiKeys.slice(0, 2).map((keyObj) => (
                    <div key={keyObj.id} className="p-3 border border-slate-200 rounded-xl space-y-2 relative bg-slate-50/40 hover:border-slate-300 transition-colors duration-150">
                      <div className="flex items-center justify-between pr-8">
                        <span className="text-xs font-semibold text-neutral-charcoal truncate">{keyObj.name}</span>
                        <span className="text-xs font-medium px-2 py-0.5 bg-green-50 text-green-700 rounded border border-green-200 shrink-0">
                          Active
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <div tabIndex={0} role="region" aria-label={`${keyObj.name} token`} className="font-mono text-xs bg-white border border-slate-200 px-2 py-1 rounded text-neutral-darkgray select-all overflow-x-auto flex-1">
                          {showApiKey && keyObj.key ? keyObj.key : `${keyObj.key_prefix}************************`}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowApiKey(!showApiKey)}
                          aria-label={showApiKey ? `Hide ${keyObj.name}` : `Show ${keyObj.name}`}
                          className="p-2 hover:bg-slate-100 rounded-lg text-neutral-darkgray hover:text-neutral-charcoal border border-slate-200 bg-white transition-colors duration-150 cursor-pointer shrink-0"
                          title={showApiKey ? 'Hide credentials' : 'Show credentials'}
                        >
                          {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => keyObj.key && triggerCopy(keyObj.key, `key-${keyObj.id}`)}
                          disabled={!keyObj.key}
                          aria-label={keyObj.key ? `Copy ${keyObj.name}` : 'Keys are shown only once'}
                          className="p-2 hover:bg-slate-100 rounded-lg text-neutral-darkgray hover:text-neutral-charcoal border border-slate-200 bg-white transition-colors duration-150 cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                          title="Copy API key"
                        >
                          {copiedText === `key-${keyObj.id}` ? <Check className="w-3.5 h-3.5 text-green-700" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  ))}

                  {apiKeys.length > 2 && (
                    <Link to={`/stores/${store.id}/keys`} className="block text-center text-xs font-medium text-neutral-darkgray hover:text-neutral-charcoal bg-slate-50 border border-slate-200 rounded-lg py-2 hover:bg-slate-100 transition-colors duration-150">
                      View all {apiKeys.length} generated credentials
                    </Link>
                  )}
                </div>
              )}

              {/* Warning Alert */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-900 leading-relaxed font-medium">
                  <strong>Security Note:</strong> These are private live authentication tokens. Do not expose private keys in public code repositories or client-side Javascript. Use them on secure server actions.
                </p>
              </div>
            </div>

          </div>
        </div>

      </div>
    </Layout>
  );
};
