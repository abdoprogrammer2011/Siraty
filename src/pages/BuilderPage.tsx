import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  LogOut,
  Monitor,
  Palette,
  QrCode,
  Save,
  Smartphone,
  Sparkles,
  User,
  MoreHorizontal,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react';
import { SiratyPage } from '../types/siraty';
import { supabase } from '../lib/supabase';
import { getPublicSiteUrl } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../lib/i18n';
import { createNewPage, getPageById, listUserPages, savePage } from '../lib/dataService';
import { ProfileRenderer } from '../components/ProfileRenderer';
import { ShareCardPanel } from '../components/ShareCardModal';
import { AiBuilderTab } from '../components/builder/AiBuilderTab';
import { InfoTab } from '../components/builder/InfoTab';
import { LinksTab } from '../components/builder/LinksTab';
import { CvTab } from '../components/builder/CvTab';
import { DesignTab } from '../components/builder/DesignTab';

type EditorTabId = 'ai' | 'info' | 'links' | 'cv' | 'design' | 'share';

export const BuilderPage: React.FC = () => {
  const { pageId } = useParams();
  const { user, signOut } = useAuth();
  const { t, locale, isRTL } = useI18n();
  const isAr = locale === 'ar';
  const publicHost = (() => {
    try { return new URL(getPublicSiteUrl()).host; } catch { return 'siraty.app'; }
  })();
  const navigate = useNavigate();
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const [page, setPage] = useState<SiratyPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<EditorTabId>('ai');
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [previewLocale, setPreviewLocale] = useState<'ar' | 'en'>('ar');

  useEffect(() => {
    if (page) setPreviewLocale((page.default_locale || page.locale || 'ar') as 'ar' | 'en');
  }, [page?.id]);
  const pageRef = useRef<SiratyPage | null>(null);
  const saveBlockedRef = useRef(false);

  const draftKey = (id: string) => `siraty-builder-draft-${id}`;
  const readDraft = (id: string): SiratyPage | null => {
    try {
      const raw = localStorage.getItem(draftKey(id));
      if (!raw) return null;
      const draft = JSON.parse(raw) as SiratyPage;
      return draft.id === id && draft.user_id === user?.id ? draft : null;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    pageRef.current = page;
  }, [page]);

  useEffect(() => {
    if (page) localStorage.setItem(draftKey(page.id), JSON.stringify(page));
  }, [page]);

  useEffect(() => {
    const persistCurrentDraft = () => {
      const current = pageRef.current;
      if (current) localStorage.setItem(draftKey(current.id), JSON.stringify(current));
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') persistCurrentDraft();
    };
    window.addEventListener('beforeunload', persistCurrentDraft);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      persistCurrentDraft();
      window.removeEventListener('beforeunload', persistCurrentDraft);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = pageRef.current;
      if (!current || saveBlockedRef.current) return;
      const snapshot = JSON.stringify(current);
      void savePage(current).then(() => {
        setSavedFlag(true);
        if (pageRef.current?.id === current.id && JSON.stringify(pageRef.current) === snapshot) {
          localStorage.removeItem(draftKey(current.id));
        }
        window.setTimeout(() => setSavedFlag(false), 1200);
      }).catch(async (error) => {
        const message = error instanceof Error ? error.message : '';
        if (message.includes('permission') || message.includes('Permission') || message.includes('Authentication required')) {
          saveBlockedRef.current = true;
          setSaveError(isAr
            ? 'لا تملك إذن حفظ هذه الصفحة بالحساب الحالي. ارجع للوحة التحكم أو سجّل الدخول بالحساب المالك.'
            : 'Permission denied for this page. Return to the dashboard or sign in with the page owner account.');
          return;
        }
        if (message.includes('EMAIL_VERIFICATION_REQUIRED') || message.includes('Email verification')) {
          try {
            await supabase?.auth.refreshSession();
          } catch {
            // Keep the clear verification guidance below.
          }
          setSaveError(isAr
            ? 'تأكيد البريد مطلوب للنشر. افتح بريدك وتأكد منه، ثم حدّث الجلسة أو أعد إرسال رسالة التأكيد.'
            : 'Email confirmation is required for publishing. Confirm your email, refresh your session, or resend the confirmation email.');
          return;
        }
        setSaveError(error instanceof Error ? error.message : 'Auto-save failed');
      });
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [isAr]);

  const snapshotBeforeAi = () => {
    if (!page) return;
    const key = `siraty-ai-snapshot-${page.id}`;
    localStorage.setItem(key, JSON.stringify({ savedAt: new Date().toISOString(), page }));
  };

  const restoreAiSnapshot = () => {
    if (!page) return;
    const raw = localStorage.getItem(`siraty-ai-snapshot-${page.id}`);
    if (!raw) return;
    try {
      const snapshot = JSON.parse(raw) as { page?: SiratyPage };
      if (snapshot.page && snapshot.page.user_id === user?.id) setPage(snapshot.page);
    } catch {
      setSaveError('Could not restore the previous snapshot');
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/', { replace: true });
    } catch {
      setSaveError(isAr ? 'تعذر تسجيل الخروج. حاول مرة أخرى.' : 'Could not sign out. Please try again.');
    } finally {
      setSigningOut(false);
      setMoreOpen(false);
    }
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!user) return;
      setLoading(true);
      try {
        if (pageId) {
          const found = await getPageById(pageId, user.id);
          if (active && found) {
            setPage(readDraft(found.id) || found);
            return;
          }
          if (active) {
            navigate('/dashboard', { replace: true });
            return;
          }
        }
        const existing = await listUserPages(user.id, locale);
        if (existing.length > 0 && active) {
          setPage(readDraft(existing[0].id) || existing[0]);
          if (!pageId) navigate(`/builder/${existing[0].id}`, { replace: true });
        } else {
          const created = await createNewPage(user.id, locale);
          if (active) {
            setPage(created);
            navigate(`/builder/${created.id}`, { replace: true });
          }
        }
      } catch {
        if (active) navigate('/dashboard', { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [pageId, user?.id, locale, navigate]);

  const applyUpdates = (updates: Partial<SiratyPage>) => {
    setPage((prev) => (prev ? { ...prev, ...updates } : prev));
    setSavedFlag(false);
    setSaveError(null);
  };

  const handleSave = async (publish = false) => {
    if (!page) return;
    saveBlockedRef.current = false;
    const snapshot = publish ? { ...page, is_published: true } : page;
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await savePage(snapshot);
      if (pageRef.current?.id === snapshot.id) {
        setPage(saved);
        localStorage.removeItem(draftKey(saved.id));
      }
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2400);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save';
      if (/permission|authentication required/i.test(message)) {
        saveBlockedRef.current = true;
        setSaveError(isAr
          ? 'لا تملك إذن حفظ هذه الصفحة بالحساب الحالي.'
          : 'Permission denied for this page.');
      } else {
        setSaveError(message);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading || !page) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  const tabs: Array<{ id: EditorTabId; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'ai', label: t.tabAi, icon: Sparkles },
    { id: 'info', label: t.tabInfo, icon: User },
    { id: 'links', label: t.tabLinks, icon: Link2 },
    { id: 'cv', label: t.tabCv, icon: FileText },
    { id: 'design', label: t.tabDesign, icon: Palette },
    { id: 'share', label: t.tabShare, icon: QrCode },
  ];

  return (
    <div className="builder-shell flex min-h-[100dvh] flex-col overflow-hidden" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Studio Top Bar */}
      <div className="builder-header sticky top-0 z-30 h-14 shrink-0 border-b border-slate-200/80 bg-white/95 px-2.5 backdrop-blur-md sm:px-4">
        <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
            <Link
              to="/dashboard"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 sm:w-auto sm:px-2.5"
              aria-label={isAr ? 'العودة للوحة التحكم' : 'Back to dashboard'}
            >
              <BackArrow className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.builderBack}</span>
            </Link>
            <button
              type="button"
              dir="ltr"
              onClick={() => navigator.clipboard.writeText(`${publicHost}/${page.username}`)}
              title={isAr ? 'نسخ الرابط' : 'Copy page URL'}
              className="min-w-0 max-w-[180px] flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[10px] font-mono text-slate-700 hover:bg-white sm:max-w-[260px]"
            >
              {publicHost}/{page.username}
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 sm:flex">
              <button type="button" onClick={() => setPreviewDevice('mobile')} aria-pressed={previewDevice === 'mobile'} className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-[11px] font-bold ${previewDevice === 'mobile' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
                <Smartphone className="h-3.5 w-3.5" /> {t.previewMobile}
              </button>
              <button type="button" onClick={() => setPreviewDevice('desktop')} aria-pressed={previewDevice === 'desktop'} className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-[11px] font-bold ${previewDevice === 'desktop' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
                <Monitor className="h-3.5 w-3.5" /> {t.previewDesktop}
              </button>
            </div>
            <a
              href={`/${page.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{t.viewPage}</span>
            </a>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((open) => !open)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                aria-label={isAr ? 'المزيد' : 'More'}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {moreOpen && (
                <div dir={isAr ? 'rtl' : 'ltr'} className="absolute end-0 top-11 z-50 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                  {page && localStorage.getItem(`siraty-ai-snapshot-${page.id}`) && (
                    <button type="button" onClick={() => { restoreAiSnapshot(); setMoreOpen(false); }} className="flex h-9 w-full items-center gap-2 rounded-lg px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                      <Sparkles className="h-3.5 w-3.5" /> {isAr ? 'استعادة نسخة AI' : 'Restore AI snapshot'}
                    </button>
                  )}
                  <Link to="/dashboard" onClick={() => setMoreOpen(false)} className="flex h-9 w-full items-center gap-2 rounded-lg px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    <LayoutDashboard className="h-3.5 w-3.5" /> {isAr ? 'لوحة التحكم' : 'Dashboard'}
                  </Link>
                  {user?.role === 'admin' && (
                    <Link to="/admin" onClick={() => setMoreOpen(false)} className="flex h-9 w-full items-center gap-2 rounded-lg px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                      <ShieldCheck className="h-3.5 w-3.5" /> Admin
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    disabled={signingOut}
                    className="flex h-9 w-full items-center gap-2 rounded-lg px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
                  >
                    <LogOut className="h-3.5 w-3.5" /> {t.signOut}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleSave(false)}
              disabled={saving}
              className="relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60 sm:px-3"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <span className={`h-2 w-2 rounded-full ${savedFlag ? 'bg-emerald-500' : 'bg-amber-400'}`} />}
              <span className="hidden sm:inline">{saving ? (isAr ? 'جارٍ الحفظ...' : 'Saving...') : savedFlag ? (isAr ? 'تم الحفظ' : 'Saved') : (isAr ? 'غير محفوظ' : 'Unsaved')}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSave(true)}
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-900 disabled:opacity-60 sm:px-4"
            >
              <Save className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isAr ? 'حفظ ونشر' : 'Save & Publish'}</span>
            </button>
          </div>
        </div>

        {saveError && (
          <div className="builder-save-error fixed inset-x-3 top-[56px] z-50 mx-auto flex max-w-[760px] flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 shadow-lg" role="alert">
            <span>{saveError}</span>
            {(saveError.includes('تأكيد البريد') || saveError.includes('Email confirmation')) && (
              <>
                <button type="button" onClick={() => void supabase?.auth.refreshSession()} className="rounded-md border border-red-200 bg-white px-2 py-1">
                  {isAr ? 'تحديث الجلسة' : 'Refresh session'}
                </button>
                <button type="button" onClick={async () => {
                  if (user?.email) await supabase?.auth.resend({ type: 'signup', email: user.email });
                }} className="rounded-md border border-red-200 bg-white px-2 py-1">
                  {isAr ? 'إعادة إرسال التأكيد' : 'Resend confirmation'}
                </button>
              </>
            )}
          </div>
        )}

        <div className="fixed bottom-3 inset-x-3 z-40 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xl lg:hidden">
          <button type="button" onClick={() => setMobilePane('editor')} className={`h-9 rounded-lg text-xs font-bold ${mobilePane === 'editor' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>{t.editorTab}</button>
          <button type="button" onClick={() => setMobilePane('preview')} className={`h-9 rounded-lg text-xs font-bold ${mobilePane === 'preview' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>{t.previewTab}</button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="builder-workspace mx-auto grid w-full max-w-[1600px] flex-1 lg:grid-cols-12">
        {/* Editor Pane */}
        <div
          className={`glass-surface flex flex-col border-e border-slate-200/70 lg:col-span-6 xl:col-span-5 ${
            mobilePane === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Tab Strip */}
          <nav
            className="flex min-h-[50px] items-end gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2"
            role="tablist"
            aria-label="Builder sections"
          >
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`relative inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-xs font-bold transition-colors ${
                    active
                      ? 'rounded-lg bg-slate-100 text-slate-950'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {active && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-emerald-600" />}
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Tab Body */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 lg:max-h-[calc(100vh-9.5rem)]">
            {tab === 'ai' && <AiBuilderTab page={page} onApply={applyUpdates} onBeforeAi={snapshotBeforeAi} />}
            {tab === 'info' && <InfoTab page={page} userId={user?.id || 'demo'} onChange={applyUpdates} />}
            {tab === 'links' && <LinksTab page={page} onChange={applyUpdates} />}
            {tab === 'cv' && <CvTab page={page} onChange={applyUpdates} />}
            {tab === 'design' && <DesignTab page={page} onChange={applyUpdates} />}
            {tab === 'share' && <ShareCardPanel page={page} compact />}
          </div>
        </div>

        {/* Live Preview Pane */}
        <div
          className={`relative flex flex-col items-center overflow-hidden p-4 sm:p-6 lg:col-span-6 xl:col-span-7 ${
            mobilePane === 'editor' ? 'hidden lg:flex' : 'flex'
          }`}
          style={{
            backgroundImage: 'radial-gradient(circle, rgba(15,23,42,.12) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
            backgroundColor: '#f7faf8',
          }}
        >
          {(page.language_mode ?? 'ar') === 'bilingual' && (
            <div className="sticky top-2 z-20 mb-3 flex rounded-xl border border-slate-200 bg-white/95 p-1 shadow-sm backdrop-blur">
              {(['ar', 'en'] as const).map((localeMode) => (
                <button
                  key={localeMode}
                  type="button"
                  onClick={() => setPreviewLocale(localeMode)}
                  className={`h-8 rounded-lg px-3 text-[11px] font-bold ${previewLocale === localeMode ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                >
                  {localeMode === 'ar' ? 'AR' : 'EN'}
                </button>
              ))}
            </div>
          )}
          {previewDevice === 'mobile' ? (
            <div className="relative my-auto w-full max-w-[390px] rounded-[2.2rem] border border-slate-300 bg-slate-100 p-2 shadow-[0_24px_70px_rgba(15,23,42,.18)]">
              <div className="mx-auto mb-2 h-4 w-24 rounded-full bg-slate-300" />
              <div className="h-[640px] overflow-y-auto rounded-[1.65rem] bg-white">
                <ProfileRenderer page={page} compact displayLocale={previewLocale} onOpenShare={() => setTab('share')} />
              </div>
            </div>
          ) : (
            <div className="my-auto w-full max-w-3xl rounded-2xl border border-slate-300 bg-white shadow-[0_24px_70px_rgba(15,23,42,.16)] overflow-hidden">
              <div dir="ltr" className="flex items-center gap-2 border-b border-slate-200 bg-slate-100 px-4 py-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <span className="ms-3 flex-1 truncate rounded-md bg-white px-3 py-1 text-[11px] font-mono text-slate-600 border border-slate-200">
                  {publicHost}/{page.username}
                </span>
              </div>
              <div className="max-h-[650px] overflow-y-auto">
                <ProfileRenderer page={page} compact displayLocale={previewLocale} onOpenShare={() => setTab('share')} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
