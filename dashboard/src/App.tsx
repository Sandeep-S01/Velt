import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './contexts/useAuth';
import { LandingPage } from './pages/LandingPage';
import { Login } from './pages/Auth/Login';
import { Signup } from './pages/Auth/Signup';
import { StoreList } from './pages/Stores/StoreList';
import { StoreDetail } from './pages/StoreDetail/StoreDetail';
import { WidgetSettings } from './pages/Settings/WidgetSettings';
import { Analytics } from './pages/Analytics/Analytics';
import { ApiKeys } from './pages/Settings/ApiKeys';
import { NotFound } from './pages/NotFound';
import { Docs } from './pages/Docs';
import { DataRetentionPolicy, PrivacyPolicy, SupportAndIncidents, TermsOfService } from './pages/Policies';

// Route guards to protect console panel URL scopes
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-10 h-10 border-4 border-brand border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

// Route guard to prevent authenticated users visiting auth screens
const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (isAuthenticated) {
    return <Navigate to="/stores" replace />;
  }

  return <>{children}</>;
};

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Velt — Semantic Product Search for Storefronts',
  '/login': 'Sign In — Velt',
  '/signup': 'Redeem Beta Invite — Velt',
  '/privacy': 'Privacy Policy — Velt',
  '/terms': 'Terms of Service — Velt',
  '/data-retention': 'Data Retention Policy — Velt',
  '/support': 'Support and Incidents — Velt',
  '/docs': 'API & Widget Docs — Velt',
  '/stores': 'My Stores — Velt Console',
};

const RouteTitleSync: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    if (ROUTE_TITLES[pathname]) {
      document.title = ROUTE_TITLES[pathname];
    } else if (pathname.startsWith('/stores/')) {
      document.title = 'Store Console — Velt';
    } else {
      document.title = 'Page Not Found — Velt';
    }
  }, [pathname]);
  return null;
};

const AppRoutes: React.FC = () => {
  return (
    <>
      <RouteTitleSync />
      <Routes>
      {/* Public Pages */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/privacy" element={<PrivacyPolicy />} />
      <Route path="/terms" element={<TermsOfService />} />
      <Route path="/data-retention" element={<DataRetentionPolicy />} />
      <Route path="/support" element={<SupportAndIncidents />} />
      <Route path="/docs" element={<Docs />} />
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <PublicRoute>
            <Signup />
          </PublicRoute>
        }
      />

      {/* Protected Console Dashboard Pages */}
      <Route
        path="/stores"
        element={
          <ProtectedRoute>
            <StoreList />
          </ProtectedRoute>
        }
      />
      <Route
        path="/stores/:storeId"
        element={
          <ProtectedRoute>
            <StoreDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/stores/:storeId/settings"
        element={
          <ProtectedRoute>
            <WidgetSettings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/stores/:storeId/analytics"
        element={
          <ProtectedRoute>
            <Analytics />
          </ProtectedRoute>
        }
      />
      <Route
        path="/stores/:storeId/keys"
        element={
          <ProtectedRoute>
            <ApiKeys />
          </ProtectedRoute>
        }
      />

      {/* 404 Route */}
      <Route path="*" element={<NotFound />} />
    </Routes>
    </>
  );
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
