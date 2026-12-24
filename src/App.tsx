import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { I18nProvider } from './lib/i18n';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Navbar } from './components/Navbar';
import { CreatorFooter } from './components/CreatorFooter';
const LandingPage = lazy(() => import('./pages/LandingPage').then((module) => ({ default: module.LandingPage })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((module) => ({ default: module.AuthPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const BuilderPage = lazy(() => import('./pages/BuilderPage').then((module) => ({ default: module.BuilderPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((module) => ({ default: module.AdminPage })));
const RedeemPage = lazy(() => import('./pages/RedeemPage').then((module) => ({ default: module.RedeemPage })));
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage').then((module) => ({ default: module.PublicProfilePage })));
const ProfilePreviewFramePage = lazy(() => import('./pages/ProfilePreviewFramePage').then((module) => ({ default: module.ProfilePreviewFramePage })));
const LeadsPage = lazy(() => import('./pages/LeadsPage').then((module) => ({ default: module.LeadsPage })));
const StoreOrdersPage = lazy(() => import('./pages/StoreOrdersPage').then((module) => ({ default: module.StoreOrdersPage })));
const NfcRedirectPage = lazy(() => import('./pages/NfcRedirectPage').then((module) => ({ default: module.NfcRedirectPage })));

function ProtectedRoute({ children }: { children: React.ReactElement }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (!user.is_verified) return <Navigate to="/auth?verification=required" replace />;
  return children;
}

function AppShell() {
  const location = useLocation();

  const isAppRoute =
    (location.pathname === '/' ||
      location.pathname.startsWith('/auth') ||
      location.pathname.startsWith('/dashboard') ||
      location.pathname.startsWith('/builder') ||
      location.pathname.startsWith('/admin') ||
      location.pathname.startsWith('/redeem')) &&
    !location.pathname.startsWith('/builder');

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip bg-[#f5f8f6] text-slate-900">
      {isAppRoute && <Navbar />}

      <div className="min-w-0 flex-1">
        <Suspense fallback={<div className="min-h-[60vh]" role="status" aria-label="Loading page" />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/redeem" element={<RedeemPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/leads"
            element={
              <ProtectedRoute>
                <LeadsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/orders"
            element={
              <ProtectedRoute>
                <StoreOrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/builder"
            element={
              <ProtectedRoute>
                <BuilderPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/builder/:pageId"
            element={
              <ProtectedRoute>
                <BuilderPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminPage />
              </ProtectedRoute>
            }
          />
          <Route path="/u/:username/nfc" element={<NfcRedirectPage />} />
          <Route path="/__preview-frame" element={<ProfilePreviewFramePage />} />
          <Route path="/:username" element={<PublicProfilePage />} />
        </Routes>
        </Suspense>
      </div>

      {/* Global Creator Footer displayed on EVERY page */}
      <CreatorFooter />

    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </I18nProvider>
  );
}
