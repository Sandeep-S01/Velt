import React, { useState } from 'react';
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';

import { VeltLogo } from './VeltLogo';
import {
  Settings,
  BarChart3,
  LogOut,
  Store as StoreIcon,
  Database,
  Key,
  Globe,
  BookOpen,
  ChevronDown,
  Plus,
  Menu,
  X
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  stores?: Array<{ id: string; name: string }>;
  selectedStoreId?: string;
}

export const Layout: React.FC<LayoutProps> = ({
  children,
  stores = [],
  selectedStoreId,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { storeId } = useParams<{ storeId: string }>();

  const activeStoreId = storeId || selectedStoreId;
  const currentStore = stores.find((s) => s.id === activeStoreId);

  // Store selector drop state
  const [storeSelectOpen, setStoreSelectOpen] = useState(false);
  // Mobile responsive sidebar open/close state
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isActive = (path: string) => location.pathname === path;

  const handleStoreChange = (id: string) => {
    setStoreSelectOpen(false);
    // Preserving sub-action routing if we switch stores
    if (location.pathname.includes('/analytics')) {
      navigate(`/stores/${id}/analytics`);
    } else if (location.pathname.includes('/settings')) {
      navigate(`/stores/${id}/settings`);
    } else if (location.pathname.includes('/keys')) {
      navigate(`/stores/${id}/keys`);
    } else {
      navigate(`/stores/${id}`);
    }
  };

  return (
    <div className="flex h-dvh bg-neutral-background text-neutral-charcoal font-sans overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3 focus:py-2 focus:bg-neutral-charcoal focus:text-white focus:rounded-lg focus:text-xs focus:font-medium"
      >
        Skip to content
      </a>

      {/* Sidebar overlay backdrop for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Console Sidebar */}
      <aside
        aria-label="Workspace navigation"
        className={`fixed inset-y-0 left-0 w-64 bg-white border-r border-slate-200 flex flex-col justify-between shrink-0 z-40 transform transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] overscroll-contain lg:relative lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col flex-1 overflow-y-auto scrollbar-light">

          {/* Logo Header */}
          <div className="h-16 flex items-center px-5 border-b border-slate-200/80 justify-between shrink-0">
            <Link className="font-sans text-lg font-semibold tracking-[-0.015em] text-neutral-charcoal flex items-center gap-2" to="/">
              <VeltLogo className="h-6 w-6 shrink-0 text-brand" />
              <span>Velt</span>
            </Link>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs font-mono font-medium bg-slate-100 border border-slate-200 text-neutral-darkgray px-2 py-0.5 rounded-full">Console</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-2 text-neutral-darkgray hover:text-neutral-charcoal lg:hidden rounded-lg hover:bg-slate-100 transition-colors duration-150"
                aria-label="Close sidebar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Store Selector Dropdown */}
          {stores.length > 0 && (
            <div className="px-4 py-3 border-b border-slate-200/80 relative shrink-0">
              <button
                type="button"
                onClick={() => setStoreSelectOpen(!storeSelectOpen)}
                aria-expanded={storeSelectOpen}
                className="w-full flex items-center justify-between px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-medium text-neutral-charcoal transition-colors duration-150 cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-5 h-5 shrink-0 bg-neutral-charcoal text-white rounded-md flex items-center justify-center font-semibold text-xs">
                    {currentStore ? currentStore.name[0].toUpperCase() : 'S'}
                  </div>
                  <span className="truncate">{currentStore ? currentStore.name : 'Select store…'}</span>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-neutral-mediumgray shrink-0 transition-transform duration-150 ${storeSelectOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Selector menu */}
              {storeSelectOpen && (
                <div className="absolute top-[90%] left-4 right-4 bg-white border border-slate-200 rounded-xl shadow-lg z-30 p-1.5 space-y-1 mt-1 origin-top animate-dropdown-in">
                  <div className="text-xs font-medium text-neutral-mediumgray px-2 py-1">Switch workspace</div>
                  {stores.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleStoreChange(s.id)}
                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs font-medium text-left transition-colors duration-150 ${
                        s.id === activeStoreId
                          ? 'bg-secondary-container/70 text-brand'
                          : 'hover:bg-slate-50 text-neutral-charcoal'
                      }`}
                    >
                      <span className="truncate">{s.name}</span>
                      {s.id === activeStoreId && <span className="w-1.5 h-1.5 shrink-0 bg-brand rounded-full"></span>}
                    </button>
                  ))}
                  <hr className="border-slate-200 my-1" />
                  <Link
                    to="/stores"
                    onClick={() => setStoreSelectOpen(false)}
                    className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium text-brand hover:bg-secondary-container/50 text-left transition-colors duration-150"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" /> Connect new store
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Navigation Links */}
          <nav className="p-4 space-y-6 flex-1">

            {/* Workspace section */}
            <div className="space-y-1">
              <div className="px-3 py-1 text-xs font-medium text-neutral-mediumgray">
                Workspace
              </div>
              <Link
                to="/stores"
                className={`flex items-center gap-3 px-3 h-9 rounded-xl text-sm font-medium transition-colors duration-150 ${
                  isActive('/stores')
                    ? 'bg-neutral-charcoal text-white'
                    : 'text-neutral-darkgray hover:bg-slate-100 hover:text-neutral-charcoal'
                }`}
              >
                <StoreIcon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                My stores
              </Link>
              {activeStoreId ? (
                <Link
                  to={`/stores/${activeStoreId}/analytics`}
                  className={`flex items-center gap-3 px-3 h-9 rounded-xl text-sm font-medium transition-colors duration-150 ${
                    isActive(`/stores/${activeStoreId}/analytics`)
                      ? 'bg-neutral-charcoal text-white'
                      : 'text-neutral-darkgray hover:bg-slate-100 hover:text-neutral-charcoal'
                  }`}
                >
                  <BarChart3 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  Search intelligence
                </Link>
              ) : (
                <button
                  type="button"
                  aria-disabled="true"
                  title="Select or connect a store first"
                  className="w-full flex items-center gap-3 px-3 h-9 rounded-xl text-sm font-medium text-neutral-mediumgray opacity-50 cursor-not-allowed text-left"
                >
                  <BarChart3 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  Search intelligence
                </button>
              )}
            </div>

            {/* Configuration section */}
            <div className="space-y-1">
              <div className="px-3 py-1 text-xs font-medium text-neutral-mediumgray">
                Configuration
              </div>
              {activeStoreId ? (
                <>
                  <Link
                    to={`/stores/${activeStoreId}`}
                    className={`flex items-center gap-3 px-3 h-9 rounded-xl text-sm font-medium transition-colors duration-150 ${
                      location.pathname === `/stores/${activeStoreId}`
                        ? 'bg-neutral-charcoal text-white'
                        : 'text-neutral-darkgray hover:bg-slate-100 hover:text-neutral-charcoal'
                    }`}
                  >
                    <Database className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    Product catalog
                  </Link>
                  <Link
                    to={`/stores/${activeStoreId}/settings`}
                    className={`flex items-center gap-3 px-3 h-9 rounded-xl text-sm font-medium transition-colors duration-150 ${
                      isActive(`/stores/${activeStoreId}/settings`)
                        ? 'bg-neutral-charcoal text-white'
                        : 'text-neutral-darkgray hover:bg-slate-100 hover:text-neutral-charcoal'
                    }`}
                  >
                    <Settings className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    Widget builder
                  </Link>
                  <Link
                    to={`/stores/${activeStoreId}/keys`}
                    className={`flex items-center gap-3 px-3 h-9 rounded-xl text-sm font-medium transition-colors duration-150 ${
                      isActive(`/stores/${activeStoreId}/keys`)
                        ? 'bg-neutral-charcoal text-white'
                        : 'text-neutral-darkgray hover:bg-slate-100 hover:text-neutral-charcoal'
                    }`}
                  >
                    <Key className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    API keys
                  </Link>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    aria-disabled="true"
                    title="Select or connect a store first"
                    className="w-full flex items-center gap-3 px-3 h-9 rounded-xl text-sm font-medium text-neutral-mediumgray opacity-50 cursor-not-allowed text-left"
                  >
                    <Database className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    Product catalog
                  </button>
                  <button
                    type="button"
                    aria-disabled="true"
                    title="Select or connect a store first"
                    className="w-full flex items-center gap-3 px-3 h-9 rounded-xl text-sm font-medium text-neutral-mediumgray opacity-50 cursor-not-allowed text-left"
                  >
                    <Settings className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    Widget builder
                  </button>
                  <button
                    type="button"
                    aria-disabled="true"
                    title="Select or connect a store first"
                    className="w-full flex items-center gap-3 px-3 h-9 rounded-xl text-sm font-medium text-neutral-mediumgray opacity-50 cursor-not-allowed text-left"
                  >
                    <Key className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    API keys
                  </button>
                </>
              )}
            </div>

            {/* Developer section */}
            <div className="space-y-1">
              <div className="px-3 py-1 text-xs font-medium text-neutral-mediumgray">
                Developer
              </div>
              <Link
                to="/docs"
                className={`flex items-center gap-3 px-3 h-9 rounded-xl text-sm font-medium transition-colors duration-150 ${
                  isActive('/docs')
                    ? 'bg-neutral-charcoal text-white'
                    : 'text-neutral-darkgray hover:bg-slate-100 hover:text-neutral-charcoal'
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                API documentation
              </Link>
              <div className="flex items-center justify-between px-3 h-9 rounded-xl text-sm font-medium text-neutral-mediumgray">
                <div className="flex items-center gap-3 min-w-0">
                  <Globe className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">Webhooks ingest</span>
                </div>
                <span className="w-2 h-2 shrink-0 rounded-full bg-green-600" aria-hidden="true"></span>
                <span className="sr-only">Operational</span>
              </div>
            </div>

          </nav>
        </div>

        {/* Profile Footer Account block */}
        <div className="p-4 border-t border-slate-200/80 bg-slate-50 shrink-0">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="w-8 h-8 shrink-0 rounded-full bg-neutral-charcoal flex items-center justify-center text-white font-semibold text-xs">
              {user?.full_name[0].toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="text-sm font-medium text-neutral-charcoal truncate leading-tight">
                {user?.full_name}
              </div>
              <div className="text-xs text-neutral-mediumgray truncate mt-0.5">{user?.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="flex items-center justify-center gap-1.5 w-full px-3 py-2 hover:bg-red-50 border border-transparent hover:border-red-100 rounded-xl text-xs font-medium text-red-700 transition-colors duration-150 mt-3 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-neutral-background">

        {/* Top Header Context bar */}
        <header className="h-16 border-b border-slate-200/80 bg-white flex items-center justify-between px-4 lg:px-8 z-10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Sidebar Hamburger Toggle */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 -ml-1 text-neutral-darkgray hover:text-neutral-charcoal lg:hidden rounded-xl hover:bg-slate-100 border border-slate-200 transition-colors duration-150"
              aria-label="Open sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>

            {currentStore ? (
              <div className="flex items-center gap-2 min-w-0">
                <StoreIcon className="w-4 h-4 text-brand shrink-0" />
                <span className="font-semibold text-sm text-neutral-charcoal truncate">
                  {currentStore.name}
                </span>
                <span className="shrink-0 px-2 py-0.5 rounded-full text-xs font-medium bg-green-50 border border-green-200 text-green-700 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span> Active
                </span>
              </div>
            ) : activeStoreId ? (
              <div className="flex items-center gap-2 text-neutral-mediumgray font-medium text-sm">
                <Globe className="w-4 h-4 animate-spin text-brand shrink-0" />
                <span>Loading workspace…</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-neutral-darkgray font-medium text-sm">
                <StoreIcon className="w-4 h-4 text-brand shrink-0" />
                <span>All stores</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {currentStore && (
              <span className="hidden sm:inline-block text-xs text-neutral-mediumgray bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg font-mono select-all">
                Store ID: {currentStore.id}
              </span>
            )}
          </div>
        </header>

        {/* Viewport content */}
        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto scrollbar-light p-4 lg:p-8 relative focus:outline-none">
          {children}
        </main>
      </div>

    </div>
  );
};
