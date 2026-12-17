import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, API_BASE_URL } from '../../lib/api';

import { Layout } from '../../components/Layout';
import type { StoreModel } from '../Stores/StoreList';
import { 
  Key, Plus, Trash2, ShieldCheck, AlertCircle, Copy, Check, Eye, EyeOff, 
  ArrowLeft, RefreshCw, Lock, Terminal
} from 'lucide-react';

interface APIKeyModel {
  id: number;
  key?: string;
  key_prefix: string;
  name: string;
  is_active: boolean;
  created_at: string;
  last_used_at?: string;
}

export const ApiKeys: React.FC = () => {
  const { storeId } = useParams<{ storeId: string }>();
  
  // States
  const [store, setStore] = useState<StoreModel | null>(null);
  const [stores, setStores] = useState<StoreModel[]>([]);
  const [apiKeys, setApiKeys] = useState<APIKeyModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [keysLoading, setKeysLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Key Generation
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyEnv, setNewKeyEnv] = useState<'production' | 'development'>('production');
  const [creatingKey, setCreatingKey] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // UI States
  const [showKeys, setShowKeys] = useState<Record<number, boolean>>({});
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const fetchStoreData = useCallback(async () => {
    if (!storeId) return;
    try {
      const data = await api.get<StoreModel>(`/stores/${storeId}`);
      setStore(data);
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
      fetchApiKeys();
      fetchStores();
    }
  }, [fetchApiKeys, fetchStoreData, fetchStores, storeId]);

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim() || !storeId) return;

    setCreatingKey(true);
    try {
      // Create key on the backend
      const newKey = await api.post<APIKeyModel>(`/stores/${storeId}/keys`, {
        name: `${newKeyName} (${newKeyEnv})`,
        is_active: true
      });
      setApiKeys((prev) => [newKey, ...prev]);
      setNewKeyName('');
      setIsModalOpen(false);
    } catch (err: any) {
      alert(err.message || 'Failed to generate key');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (keyId: number) => {
    if (!confirm('Revoke this API key? Apps using it will immediately lose access.') || !storeId) return;

    try {
      await api.delete(`/stores/${storeId}/keys/${keyId}`);
      setApiKeys((prev) => prev.filter((k) => k.id !== keyId));
    } catch (err: any) {
      alert(err.message || 'Failed to revoke key');
    }
  };

  const triggerCopy = (text: string, identifier: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(identifier);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const toggleShowKey = (id: number) => {
    setShowKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading) {
    return (
      <Layout stores={stores} selectedStoreId={storeId}>
        <div className="flex flex-col items-center justify-center py-32 space-y-4">
          <RefreshCw className="w-8 h-8 animate-spin text-brand" />
          <h2 className="text-sm font-semibold text-neutral-mediumgray">Loading keys console...</h2>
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
          <h2 className="text-lg font-bold text-neutral-charcoal mb-2">Failed to load Storefront Keys</h2>
          <p className="text-xs text-neutral-mediumgray mb-6">{error || 'The requested storefront could not be located.'}</p>
          <Link to="/stores" className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-xl transition-all">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to My Stores
          </Link>
        </div>
      </Layout>
    );
  }
  const primaryApiKey = 'ss_live_REPLACE_WITH_NEW_KEY';

  return (
    <Layout stores={stores} selectedStoreId={store.id}>
      <div className="max-w-5xl mx-auto space-y-8 pb-16">
        
        {/* Header Hero Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link
                to={`/stores/${store.id}`}
                aria-label="Back to store overview"
                className="p-1 text-neutral-mediumgray hover:text-neutral-charcoal transition-colors duration-150"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </Link>
              <span className="text-xs text-neutral-mediumgray font-medium">
                Developer credentials
              </span>
            </div>
            <h1 className="text-2xl font-semibold text-neutral-charcoal tracking-[-0.02em]">API key manager</h1>
            <p className="text-xs text-neutral-mediumgray">Manage private access tokens to query Velt semantic search indices.</p>
          </div>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2.5 bg-brand hover:bg-brand-dark text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 transition-[background-color,transform] duration-150 active:scale-[0.97] shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Generate API key
          </button>
        </div>

        {/* Credentials Table / Grid */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-neutral-charcoal flex items-center gap-2">
                <Key className="w-4 h-4 text-brand" /> Active private keys
              </h2>
              <p className="text-xs text-neutral-mediumgray">Tokens that grant query access to your indexed store catalog database.</p>
            </div>

            <button
              type="button"
              onClick={fetchApiKeys}
              aria-label="Refresh API keys list"
              className="p-2 hover:bg-slate-50 border border-slate-200 rounded-lg text-neutral-darkgray hover:text-neutral-charcoal transition-colors duration-150 bg-white cursor-pointer"
              title="Refresh API keys list"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {keysLoading ? (
            <div className="p-16 flex flex-col items-center justify-center space-y-2">
              <RefreshCw className="w-6 h-6 animate-spin text-brand" />
              <span className="text-xs text-neutral-mediumgray font-medium">Fetching security credentials…</span>
            </div>
          ) : apiKeys.length === 0 ? (
            <div className="p-16 text-center">
              <Lock className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-sm font-semibold text-neutral-charcoal">No generated API keys</h3>
              <p className="text-xs text-neutral-mediumgray mt-1 max-w-sm mx-auto leading-relaxed">
                Generate a private access key for this storefront to begin integrating server-side search requests.
              </p>
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="API keys table" className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-neutral-mediumgray font-medium border-b border-slate-100 text-xs">
                    <th className="px-6 py-3">Key name</th>
                    <th className="px-6 py-3">Private token</th>
                    <th className="px-6 py-3">Created</th>
                    <th className="px-6 py-3">Last used</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-neutral-darkgray tabular-nums">
                  {apiKeys.map((keyObj) => {
                    const isShown = showKeys[keyObj.id] || false;
                    const isEnvDev = keyObj.name.toLowerCase().includes('(development)') || keyObj.name.toLowerCase().includes('dev');
                    const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
                    return (
                      <tr key={keyObj.id} className="hover:bg-slate-50/50 transition-colors duration-150">
                        <td className="px-6 py-4 truncate max-w-[160px]">
                          <div className="space-y-1">
                            <span className="text-neutral-charcoal font-semibold block truncate" title={keyObj.name}>{keyObj.name}</span>
                            <span className={`inline-block text-xs px-2 py-0.5 font-medium rounded border ${
                              isEnvDev
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-green-50 text-green-700 border-green-200'
                            }`}>
                              {isEnvDev ? 'Development' : 'Production'}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-mono text-xs">
                          <div className="flex items-center gap-2">
                            <div className="bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded text-neutral-charcoal select-all overflow-x-auto max-w-xs md:max-w-sm">
                              {isShown && keyObj.key ? keyObj.key : `${keyObj.key_prefix}************************`}
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleShowKey(keyObj.id)}
                              aria-label={isShown ? `Hide ${keyObj.name}` : `Reveal ${keyObj.name}`}
                              className="p-2 hover:bg-slate-100 rounded-lg border border-slate-200 bg-white text-neutral-darkgray hover:text-neutral-charcoal transition-colors duration-150 cursor-pointer shrink-0"
                              title={isShown ? 'Hide key' : 'Reveal key'}
                            >
                              {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => keyObj.key && triggerCopy(keyObj.key, `key-${keyObj.id}`)}
                              disabled={!keyObj.key}
                              aria-label={keyObj.key ? `Copy ${keyObj.name}` : 'Keys are shown only once'}
                              className="p-2 hover:bg-slate-100 rounded-lg border border-slate-200 bg-white text-neutral-darkgray hover:text-neutral-charcoal transition-colors duration-150 cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                              title={keyObj.key ? 'Copy newly generated key' : 'Keys are shown only once'}
                            >
                              {copiedText === `key-${keyObj.id}` ? <Check className="w-3.5 h-3.5 text-green-700" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-neutral-mediumgray">
                          {dateFmt.format(new Date(keyObj.created_at))}
                        </td>
                        <td className="px-6 py-4 text-neutral-mediumgray">
                          {keyObj.last_used_at ? dateFmt.format(new Date(keyObj.last_used_at)) : 'Never used'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleRevokeKey(keyObj.id)}
                            aria-label={`Revoke ${keyObj.name}`}
                            className="p-2 hover:bg-red-50 border border-transparent hover:border-red-100 text-neutral-mediumgray hover:text-red-700 rounded-lg transition-colors duration-150 cursor-pointer inline-flex items-center"
                            title="Revoke and delete API key"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Security / Documentation Block Split */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {/* Security Best Practices */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-neutral-charcoal flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-green-700" />
              <span>Velt credentials policy</span>
            </h2>

            <ul className="space-y-3 text-xs text-neutral-darkgray leading-relaxed list-disc pl-4">
              <li>
                <strong className="text-neutral-charcoal">Client vs server:</strong> Private keys (<code className="font-mono">ss_live_…</code>) carry read and write permissions to index databases. Keep them server-side only.
              </li>
              <li>
                <strong className="text-neutral-charcoal">Revocation warning:</strong> Revoking a key deletes it from active routers immediately. Storefront requests using deleted keys will fail.
              </li>
              <li>
                <strong className="text-neutral-charcoal">Token rotation:</strong> Rotate keys every 90 days in production stores.
              </li>
            </ul>
          </div>

          {/* Quick cURL lookup */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-slate-100 space-y-3 relative overflow-hidden">
            <h2 className="text-base font-semibold text-white flex items-center gap-1.5">
              <Terminal className="w-4 h-4 text-brand-light" />
              <span>cURL query sandbox</span>
            </h2>

            <p className="text-xs text-slate-300 leading-relaxed">
              Verify vector query operations on your catalog indices directly via cURL:
            </p>

            <div className="relative group">
              <button
                type="button"
                aria-label="Copy cURL example"
                onClick={() => triggerCopy(`curl -X POST ${API_BASE_URL}/search \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${primaryApiKey}" \\
  -d '{"query": "summer apparel", "store_id": "${store.id}"}'`, 'curl')}
                className="absolute right-2 top-2 p-2 bg-slate-800 hover:bg-slate-700 rounded text-slate-300 hover:text-white border border-slate-700/60 transition-colors duration-150 cursor-pointer"
              >
                {copiedText === 'curl' ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <pre
                tabIndex={0}
                role="region"
                aria-label="cURL query example"
                className="bg-black/50 border border-slate-800 rounded-xl p-3.5 font-mono text-xs text-slate-200 overflow-x-auto select-all leading-relaxed"
              >
{`curl -X POST ${API_BASE_URL}/search \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${primaryApiKey}" \\
  -d '{"query": "summer apparel", "store_id": "${store.id}"}'`}
              </pre>

            </div>
          </div>
        </div>

        {/* Create API Key Modal Overlay */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-neutral-charcoal/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="generate-key-title"
              className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden overscroll-contain animate-slide-up"
            >

              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                <Key className="w-4 h-4 text-brand" />
                <h2 id="generate-key-title" className="font-semibold text-neutral-charcoal text-base">Generate developer key</h2>
              </div>

              {/* Form body */}
              <form onSubmit={handleGenerateKey} className="p-6 space-y-5">
                <div className="space-y-2">
                  <label htmlFor="new-key-name" className="block text-xs font-medium text-neutral-darkgray">
                    Key name / identifier
                  </label>
                  <input
                    id="new-key-name"
                    type="text"
                    required
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    className="block w-full px-4 py-3 bg-white border border-slate-300 rounded-xl text-neutral-charcoal text-base sm:text-sm font-medium focus:outline-none focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand transition-[border-color,box-shadow] duration-150"
                    placeholder="e.g. Production Mobile SDK"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="new-key-env" className="block text-xs font-medium text-neutral-darkgray">
                    Scope environment
                  </label>
                  <select
                    id="new-key-env"
                    value={newKeyEnv}
                    onChange={(e) => setNewKeyEnv(e.target.value as any)}
                    className="block w-full px-4 py-3 bg-white border border-slate-300 rounded-xl text-neutral-charcoal text-base sm:text-sm font-medium focus:outline-none focus:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand transition-[border-color,box-shadow] duration-150 cursor-pointer"
                  >
                    <option value="production">Production environment</option>
                    <option value="development">Development sandbox</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-medium text-neutral-darkgray transition-colors duration-150 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingKey}
                    className="px-5 py-2.5 bg-brand text-white font-semibold rounded-xl hover:bg-brand-dark transition-[background-color,transform] duration-150 enabled:active:scale-[0.97] cursor-pointer flex items-center gap-1.5 disabled:opacity-50 text-xs"
                  >
                    {creatingKey ? 'Generating…' : 'Create key'}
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
