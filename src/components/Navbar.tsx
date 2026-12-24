import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Gift, Globe, LayoutDashboard, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../contexts/AuthContext';
import { Logo } from './Logo';

export const Navbar: React.FC = () => {
  const { locale, toggleLocale, t } = useI18n();
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const isLanding = location.pathname === '/';
  const isAdmin = user?.role === 'admin';

  const handleSignOut = async () => {
    setSigningOut(true);
    setSignOutError(null);
    try {
      await signOut();
      setOpen(false);
      navigate('/', { replace: true });
    } catch {
      setSignOutError(locale === 'ar' ? 'تعذر تسجيل الخروج. حاول مرة أخرى.' : 'Could not sign out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="relative sticky top-0 z-40 px-3 pt-3 no-print">
      <div className="glass-surface mx-auto flex h-16 max-w-7xl items-center justify-between rounded-2xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-7">
          <Link to="/" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-lg">
            <Logo />
          </Link>

          {isLanding && (
            <nav className="hidden items-center gap-1 rounded-full border border-slate-200/70 bg-white/55 p-1 text-sm font-medium text-slate-600 lg:flex" aria-label="Main">
              <a href="#features" className="rounded-full px-3 py-2 transition-colors hover:bg-white/80 hover:text-emerald-800">
                {t.navFeatures}
              </a>
              <a href="#showcase" className="rounded-full px-3 py-2 transition-colors hover:bg-white/80 hover:text-emerald-800">
                {t.navTemplates}
              </a>
              <a href="#pricing" className="rounded-full px-3 py-2 transition-colors hover:bg-white/80 hover:text-emerald-800">
                {t.navPricing}
              </a>
              <Link to="/redeem" className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-emerald-800 transition-colors hover:bg-white/80">
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{locale === 'ar' ? 'تفعيل كود' : 'Redeem'}</span>
              </Link>
            </nav>
          )}
        </div>

        <div className="hidden items-center gap-2.5 lg:flex">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/60 px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-white"
          >
            <Globe className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>{locale === 'ar' ? 'EN' : 'عربي'}</span>
          </button>

          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-900 bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Admin</span>
            </Link>
          )}

          {user ? (
            <>
              <Link
                to="/dashboard"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-900"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>{t.navDashboard}</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/60 px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-white disabled:cursor-wait disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{t.signOut}</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/auth"
                className="inline-flex h-10 items-center rounded-xl px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-white/70"
              >
                {t.navSignIn}
              </Link>
              <Link
                to="/auth?mode=signup"
                className="inline-flex h-10 items-center rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-900"
              >
                {t.navStartFree}
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu buttons */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={toggleLocale}
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200/80 bg-white/50 px-2.5 text-xs font-semibold text-slate-700"
            aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
          >
            <Globe className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>{locale === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white/50 text-slate-700 transition-colors hover:bg-white"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-navigation"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div
          id="mobile-navigation"
          className="glass-flyout safe-area-flyout flyout-enter absolute top-full mt-2 space-y-3 rounded-3xl p-4 lg:hidden"
          role="navigation"
          aria-label={locale === 'ar' ? 'التنقل' : 'Mobile navigation'}
        >
          {isLanding && (
            <div className="flex flex-col gap-1 border-b border-slate-200/70 pb-3 text-sm font-medium text-slate-700">
              <a href="#features" onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-white/70">
                {t.navFeatures}
              </a>
              <a href="#showcase" onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-white/70">
                {t.navTemplates}
              </a>
              <a href="#pricing" onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-white/70">
                {t.navPricing}
              </a>
              <Link to="/redeem" onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-emerald-800 hover:bg-white/70">
                {locale === 'ar' ? 'تفعيل كود Pro' : 'Redeem Pro Code'}
              </Link>
            </div>
          )}

          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setOpen(false)}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-semibold text-white"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{locale === 'ar' ? 'لوحة الأدمن' : 'Admin Panel'}</span>
            </Link>
          )}

          {user ? (
            <>
              <Link
                to="/dashboard"
                onClick={() => setOpen(false)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 text-sm font-semibold text-white"
              >
                <LayoutDashboard className="h-4 w-4" />
                {t.navDashboard}
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white/70 text-sm font-semibold text-slate-700 transition-colors hover:bg-white disabled:cursor-wait disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {t.signOut}
              </button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/auth"
                onClick={() => setOpen(false)}
                className="flex h-11 items-center justify-center rounded-xl border border-slate-300 text-sm font-semibold text-slate-800"
              >
                {t.navSignIn}
              </Link>
              <Link
                to="/auth?mode=signup"
                onClick={() => setOpen(false)}
                className="flex h-11 items-center justify-center rounded-xl bg-emerald-700 text-sm font-semibold text-white"
              >
                {t.navStartFree}
              </Link>
            </div>
          )}
        </div>
      )}
      {signOutError && (
        <p className="mx-auto mt-2 max-w-7xl rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700" role="alert">
          {signOutError}
        </p>
      )}
    </header>
  );
};
