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
    <div className="flex h-screen bg-neutral-background text-neutral-charcoal font-sans overflow-hidden">
      
      {/* Sidebar overlay backdrop for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/30 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Console Sidebar */}
      <aside className={`fixed inset-y-0 left-0 w-64 bg-white border-r border-neutral-charcoal/8 flex flex-col justify-between shrink-0 z-40 transform transition-transform duration-200 ease-out lg:relative lg:translate-x-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="flex flex-col flex-1 overflow-y-auto scrollbar-light">
          
          {/* Logo Header */}
          <div className="h-16 flex items-center px-5 border-b border-neutral-charcoal/8 justify-between shrink-0">
            <Link className="font-sans text-lg font-semibold tracking-tight text-neutral-charcoal flex items-center gap-2" to="/">
              <VeltLogo className="h-6 w-6 text-brand shrink-0" />
              <span>Velt</span>
            </Link>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-mono bg-neutral-lightgray border border-neutral-charcoal/8 text-neutral-darkgray px-2 py-0.5 rounded">Console</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1 text-neutral-mediumgray hover:text-neutral-charcoal lg:hidden rounded-lg hover:bg-neutral-lightgray transition-colors"
                aria-label="Close sidebar"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          {/* Store Selector Dropdown */}
          {stores.length > 0 && (
            <div className="px-4 py-3 border-b border-neutral-charcoal/8 relative shrink-0">
              <button
                onClick={() => setStoreSelectOpen(!storeSelectOpen)}
                className="w-full h-9 flex items-center justify-between px-3 bg-neutral-background hover:bg-neutral-lightgray border border-neutral-charcoal/8 rounded-lg text-xs font-medium text-neutral-charcoal transition-colors"
              >
                <div className="flex items-center gap-2 truncate">
                  <div className="w-5 h-5 bg-neutral-charcoal text-white rounded flex items-center justify-center font-medium text-[11px]">
                    {currentStore ? currentStore.name[0].toUpperCase() : 'S'}
                  </div>
                  <span className="truncate">{currentStore ? currentStore.name : 'Select store'}</span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-mediumgray shrink-0" strokeWidth={1.5} />
              </button>

              {/* Selector menu */}
              {storeSelectOpen && (
                <div className="absolute top-[90%] left-4 right-4 bg-white border border-neutral-charcoal/10 rounded-xl shadow-md z-30 p-1.5 space-y-1 mt-1 animate-slide-up">
                  <div className="text-[11px] font-medium text-neutral-mediumgray px-2 py-1">Switch workspace</div>
                  {stores.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => handleStoreChange(s.id)}
                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs font-medium text-left transition-colors ${
                        s.id === activeStoreId
                          ? 'bg-neutral-lightgray text-neutral-charcoal'
                          : 'hover:bg-neutral-background text-neutral-darkgray'
                      }`}
                    >
                      <span className="truncate">{s.name}</span>
                      {s.id === activeStoreId && <span className="w-1.5 h-1.5 bg-brand rounded-full"></span>}
                    </button>
                  ))}
                  <hr className="border-neutral-charcoal/8 my-1" />
                  <Link
                    to="/stores"
                    onClick={() => setStoreSelectOpen(false)}
                    className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium text-brand-dark hover:bg-neutral-background text-left transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.5} /> Connect new store
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Navigation Links */}
          <nav className="p-4 space-y-6 flex-1">
            
            {/* Workspace section */}
            <div className="space-y-1">
              <div className="px-3 pb-1 text-xs font-medium text-neutral-mediumgray">
                Workspace
              </div>
              <Link
                to="/stores"
                className={`h-9 flex items-center gap-2.5 px-3 rounded-lg text-[13px] font-medium transition-colors ${
                  isActive('/stores')
                    ? 'bg-neutral-charcoal text-white'
                    : 'text-neutral-darkgray hover:bg-neutral-lightgray/70 hover:text-neutral-charcoal'
                }`}
              >
                <StoreIcon className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                My Stores
              </Link>
              <Link
                to={activeStoreId ? `/stores/${activeStoreId}/analytics` : '#'}
                className={`h-9 flex items-center gap-2.5 px-3 rounded-lg text-[13px] font-medium transition-colors ${
                  !activeStoreId 
                    ? 'opacity-40 cursor-not-allowed text-neutral-mediumgray' 
                    : isActive(`/stores/${activeStoreId}/analytics`)
                      ? 'bg-neutral-charcoal text-white'
                      : 'text-neutral-darkgray hover:bg-neutral-lightgray/70 hover:text-neutral-charcoal'
                }`}
                onClick={(e) => {
                  if (!activeStoreId) {
                    e.preventDefault();
                    alert('Please select or connect a store first.');
                  }
                }}
              >
                <BarChart3 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                Search Intelligence
              </Link>
            </div>

            {/* Configuration section */}
            <div className="space-y-1">
              <div className="px-3 pb-1 text-xs font-medium text-neutral-mediumgray">
                Configuration
              </div>
              <Link
                to={activeStoreId ? `/stores/${activeStoreId}` : '#'}
                className={`h-9 flex items-center gap-2.5 px-3 rounded-lg text-[13px] font-medium transition-colors ${
                  !activeStoreId 
                    ? 'opacity-40 cursor-not-allowed text-neutral-mediumgray' 
                    : location.pathname === `/stores/${activeStoreId}`
                      ? 'bg-neutral-charcoal text-white'
                      : 'text-neutral-darkgray hover:bg-neutral-lightgray/70 hover:text-neutral-charcoal'
                }`}
                onClick={(e) => {
                  if (!activeStoreId) {
                    e.preventDefault();
                    alert('Please select or connect a store first.');
                  }
                }}
              >
                <Database className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                Product Catalog
              </Link>
              <Link
                to={activeStoreId ? `/stores/${activeStoreId}/settings` : '#'}
                className={`h-9 flex items-center gap-2.5 px-3 rounded-lg text-[13px] font-medium transition-colors ${
                  !activeStoreId 
                    ? 'opacity-40 cursor-not-allowed text-neutral-mediumgray' 
                    : isActive(`/stores/${activeStoreId}/settings`)
                      ? 'bg-neutral-charcoal text-white'
                      : 'text-neutral-darkgray hover:bg-neutral-lightgray/70 hover:text-neutral-charcoal'
                }`}
                onClick={(e) => {
                  if (!activeStoreId) {
                    e.preventDefault();
                    alert('Please select or connect a store first.');
                  }
                }}
              >
                <Settings className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                Widget Builder
              </Link>
              <Link
                to={activeStoreId ? `/stores/${activeStoreId}/keys` : '#'}
                className={`h-9 flex items-center gap-2.5 px-3 rounded-lg text-[13px] font-medium transition-colors ${
                  !activeStoreId 
                    ? 'opacity-40 cursor-not-allowed text-neutral-mediumgray' 
                    : isActive(`/stores/${activeStoreId}/keys`)
                      ? 'bg-neutral-charcoal text-white'
                      : 'text-neutral-darkgray hover:bg-neutral-lightgray/70 hover:text-neutral-charcoal'
                }`}
                onClick={(e) => {
                  if (!activeStoreId) {
                    e.preventDefault();
                    alert('Please select or connect a store first.');
                  }
                }}
              >
                <Key className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                API Keys
              </Link>
            </div>

            {/* Developer section */}
            <div className="space-y-1">
              <div className="px-3 pb-1 text-xs font-medium text-neutral-mediumgray">
                Developer
              </div>
              <Link
                to="/docs"
                className={`h-9 flex items-center gap-2.5 px-3 rounded-lg text-[13px] font-medium transition-colors ${
                  isActive('/docs')
                    ? 'bg-neutral-charcoal text-white'
                    : 'text-neutral-darkgray hover:bg-neutral-lightgray/70 hover:text-neutral-charcoal'
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                Documentation API
              </Link>
              <div className="h-9 flex items-center justify-between px-3 rounded-lg text-[13px] font-medium text-neutral-darkgray cursor-default select-none">
                <div className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  Webhooks Ingest
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-success"></span>
              </div>
            </div>

          </nav>
        </div>

        {/* Profile Footer Account block */}
        <div className="p-4 border-t border-neutral-charcoal/8 bg-neutral-background shrink-0">
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="w-8 h-8 rounded-full bg-neutral-charcoal flex items-center justify-center text-white font-medium text-xs">
              {user?.full_name[0].toUpperCase() || 'U'}
            </div>
            <div className="overflow-hidden">
              <div className="text-xs font-semibold text-neutral-charcoal truncate leading-tight">
                {user?.full_name}
              </div>
              <div className="text-[11px] text-neutral-mediumgray truncate mt-0.5">{user?.email}</div>
            </div>
          </div>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="flex items-center justify-center gap-1.5 w-full h-9 px-3 hover:bg-red-50 border border-transparent hover:border-red-200 rounded-lg text-xs font-medium text-red-700 transition-colors mt-3 cursor-pointer"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.5} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex flex-col overflow-hidden bg-neutral-background">
        
        {/* Top Header Context bar */}
        <header className="h-16 border-b border-neutral-charcoal/8 bg-white flex items-center justify-between px-4 lg:px-8 z-10 shrink-0">
          <div className="flex items-center gap-3">
            {/* Mobile Sidebar Hamburger Toggle */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-1.5 -ml-1 text-neutral-mediumgray hover:text-neutral-charcoal lg:hidden rounded-lg hover:bg-neutral-background border border-neutral-charcoal/8 transition-colors"
              aria-label="Open sidebar"
            >
              <Menu className="w-4 h-4" strokeWidth={1.5} />
            </button>

            {currentStore ? (
              <div className="flex items-center gap-2.5">
                <StoreIcon className="w-4 h-4 text-neutral-mediumgray" strokeWidth={1.5} />
                <span className="font-semibold text-sm text-neutral-charcoal">
                  {currentStore.name}
                </span>
                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-green-50 border border-green-200 text-green-700 inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-success"></span>Active
                </span>
              </div>
            ) : activeStoreId ? (
              <div className="flex items-center gap-2 text-neutral-mediumgray font-medium text-sm">
                <Globe className="w-4 h-4 animate-spin text-brand" strokeWidth={1.5} />
                <span>Loading workspace</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-neutral-darkgray font-medium text-sm">
                <StoreIcon className="w-4 h-4 text-neutral-mediumgray" strokeWidth={1.5} />
                <span>All stores</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4">
            {currentStore && (
              <span className="hidden sm:inline-block text-xs text-neutral-mediumgray bg-neutral-background border border-neutral-charcoal/8 px-2.5 py-1 rounded font-mono select-all">
                {currentStore.id}
              </span>
            )}
          </div>
        </header>

        {/* Viewport content */}
        <main className="flex-1 overflow-y-auto scrollbar-light p-4 lg:p-8 relative">
          {children}
        </main>
      </div>

    </div>
  );
};
