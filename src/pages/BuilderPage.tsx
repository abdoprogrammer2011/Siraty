import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  FileText,
  Link2,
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
  const [wideEditor, setWideEditor] = useState(false);
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [previewLocale, setPreviewLocale] = useState<'ar' | 'en'>('ar');

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1280px)');
    const update = () => setWideEditor(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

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

  const activeTabIndex = Math.max(0, tabs.findIndex((item) => item.id === tab));
  const activeTab = tabs[activeTabIndex];
  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const currentIndex = tabs.findIndex((item) => item.id === tab);
    const nextKey = wideEditor ? 'ArrowDown' : isRTL ? 'ArrowLeft' : 'ArrowRight';
    const previousKey = wideEditor ? 'ArrowUp' : isRTL ? 'ArrowRight' : 'ArrowLeft';
    let nextIndex: number | null = null;

    if (event.key === nextKey) nextIndex = (currentIndex + 1) % tabs.length;
    if (event.key === previousKey) nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    setTab(nextTab.id);
    requestAnimationFrame(() => document.getElementById(`builder-tab-${nextTab.id}`)?.focus());
  };

  const saveLabel = saving
    ? isAr ? 'جارٍ الحفظ' : 'Saving'
    : savedFlag
      ? isAr ? 'تم الحفظ' : 'Saved'
      : isAr ? 'تعديلات غير محفوظة' : 'Unsaved changes';

  return (
    <div className="builder-shell flex min-h-[100dvh] flex-col overflow-x-clip" dir={isRTL ? 'rtl' : 'ltr'}>
      <header className="builder-header sticky top-0 z-30 shrink-0">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
          <div className="builder-topline flex h-14 items-center justify-between gap-3 sm:h-16">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Link
              to="/dashboard"
              className="builder-back inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 sm:w-auto sm:px-3"
              aria-label={isAr ? 'العودة للوحة التحكم' : 'Back to dashboard'}
            >
              <BackArrow className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.builderBack}</span>
            </Link>
            <button
              type="button"
              dir="ltr"
              onClick={() => navigator.clipboard.writeText(`${publicHost}/${page.username}`)}
              title={isAr ? 'نسخ رابط الصفحة' : 'Copy profile link'}
              aria-label={isAr ? `نسخ رابط صفحة ${page.display_name}` : `Copy ${page.display_name}'s profile link`}
              className="builder-page-link flex min-w-0 max-w-[300px] flex-1 flex-col items-start truncate rounded-xl px-2.5 py-1 text-start transition-colors hover:bg-slate-100"
            >
              <span className="hidden max-w-full truncate text-xs font-semibold text-slate-800 sm:block">
                {isAr ? 'استوديو سيرتي' : 'Siraty Studio'}
              </span>
              <span className="max-w-full truncate font-mono text-[11px] text-slate-500">
                {publicHost}/{page.username}
              </span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((open) => !open)}
                aria-expanded={moreOpen}
                aria-haspopup="true"
                aria-controls="builder-more-menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50"
                aria-label={isAr ? 'المزيد' : 'More'}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {moreOpen && (
                <div id="builder-more-menu" dir={isRTL ? 'rtl' : 'ltr'} className="glass-flyout absolute end-0 top-[calc(100%+8px)] z-50 w-56 rounded-2xl p-1.5 shadow-xl">
                  {page && localStorage.getItem(`siraty-ai-snapshot-${page.id}`) && (
                    <button type="button" onClick={() => { restoreAiSnapshot(); setMoreOpen(false); }} className="flex h-10 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100">
                      <Sparkles className="h-3.5 w-3.5" /> {isAr ? 'استعادة نسخة AI' : 'Restore AI snapshot'}
                    </button>
                  )}
                  <Link to="/dashboard" onClick={() => setMoreOpen(false)} className="flex h-10 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100">
                    <LayoutDashboard className="h-3.5 w-3.5" /> {isAr ? 'لوحة التحكم' : 'Dashboard'}
                  </Link>
                  {user?.role === 'admin' && (
                    <Link to="/admin" onClick={() => setMoreOpen(false)} className="flex h-10 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100">
                      <ShieldCheck className="h-3.5 w-3.5" /> Admin
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    disabled={signingOut}
                    className="flex h-10 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-wait disabled:opacity-60"
                  >
                    <LogOut className="h-3.5 w-3.5" /> {t.signOut}
                  </button>
                </div>
              )}
            </div>

            <div className="hidden items-center gap-2 sm:flex">
              <span className="builder-save-status" role="status" aria-live="polite">
                <span className={`builder-save-dot ${savedFlag ? 'is-saved' : saving ? 'is-saving' : 'is-unsaved'}`} aria-hidden="true" />
                {saveLabel}
              </span>
              <button type="button" onClick={() => void handleSave(false)} disabled={saving} className="builder-action-secondary">
                {isAr ? 'حفظ' : 'Save'}
              </button>
              <button type="button" onClick={() => void handleSave(true)} disabled={saving} className="builder-action-primary">
                <Save className="h-4 w-4" aria-hidden="true" />
                {isAr ? 'حفظ ونشر' : 'Save & publish'}
              </button>
            </div>
          </div>
        </div>

        <div className="builder-mobile-actions flex items-center justify-between gap-3 pb-3 sm:hidden">
          <span className="builder-save-status min-w-0 truncate" role="status" aria-live="polite">
            <span className={`builder-save-dot ${savedFlag ? 'is-saved' : saving ? 'is-saving' : 'is-unsaved'}`} aria-hidden="true" />
            {saveLabel}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={() => void handleSave(false)} disabled={saving} className="builder-action-secondary">
              {isAr ? 'حفظ' : 'Save'}
            </button>
            <button type="button" onClick={() => void handleSave(true)} disabled={saving} className="builder-action-primary">
              <Save className="h-4 w-4" aria-hidden="true" />
              {isAr ? 'نشر' : 'Publish'}
            </button>
          </div>
        </div>

        {saveError && (
          <div className="builder-save-error fixed inset-x-3 top-[calc(64px+env(safe-area-inset-top,0px))] z-50 mx-auto flex max-w-[760px] flex-wrap items-center gap-2 rounded-2xl border border-red-200 bg-white px-4 py-3 text-sm font-medium text-red-800 shadow-lg" role="alert">
            <span>{saveError}</span>
            {(saveError.includes('تأكيد البريد') || saveError.includes('Email confirmation')) && (
              <>
                <button type="button" onClick={() => void supabase?.auth.refreshSession()} className="rounded-lg border border-red-200 bg-white px-3 py-2">
                  {isAr ? 'تحديث الجلسة' : 'Refresh session'}
                </button>
                <button type="button" onClick={async () => {
                  if (user?.email) await supabase?.auth.resend({ type: 'signup', email: user.email });
                }} className="rounded-lg border border-red-200 bg-white px-3 py-2">
                  {isAr ? 'إعادة إرسال التأكيد' : 'Resend confirmation'}
                </button>
              </>
            )}
          </div>
        )}
        </div>
      </header>

      <main className="builder-workspace mx-auto grid w-full max-w-[1600px] flex-1 lg:grid-cols-12">
        <div
          className={`builder-editor-pane flex min-h-0 flex-col overflow-hidden border-e border-slate-200/70 lg:col-span-6 xl:col-span-5 ${
            mobilePane === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="builder-editor-layout flex min-h-0 flex-1 flex-col xl:flex-row">
            <nav
              className="builder-tablist flex min-h-12 shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-200 px-2 xl:min-h-0 xl:w-40 xl:flex-col xl:items-stretch xl:gap-1.5 xl:overflow-y-auto xl:overflow-x-hidden xl:border-b-0 xl:border-e xl:px-3 xl:py-5"
              role="tablist"
              aria-label={isAr ? 'أقسام محرر الصفحة' : 'Builder sections'}
              aria-orientation={wideEditor ? 'vertical' : 'horizontal'}
            >
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    id={`builder-tab-${item.id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="builder-tab-panel"
                    tabIndex={active ? 0 : -1}
                    onClick={() => setTab(item.id)}
                    onKeyDown={handleTabKeyDown}
                    className="builder-tab relative inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-start text-sm font-medium transition-colors xl:w-full"
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <section
              id="builder-tab-panel"
              role="tabpanel"
              aria-labelledby={`builder-tab-${tab}`}
              tabIndex={0}
              className="builder-editor-scroll min-w-0 flex-1 overflow-y-auto px-4 pb-28 pt-5 sm:px-6 sm:pt-6 xl:max-h-[calc(100dvh-64px)]"
            >
              <div className="builder-section-heading mb-5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="builder-section-step">
                    {isAr ? `القسم ${activeTabIndex + 1} من ${tabs.length}` : `Section ${activeTabIndex + 1} of ${tabs.length}`}
                  </p>
                  <h2 className="mt-1 truncate text-lg font-semibold text-slate-900 sm:text-xl">{activeTab.label}</h2>
                </div>
                <span className="builder-live-badge shrink-0">
                  <span className="builder-live-dot" aria-hidden="true" />
                  {isAr ? 'معاينة مباشرة' : 'Live preview'}
                </span>
              </div>
              {tab === 'ai' && <AiBuilderTab page={page} onApply={applyUpdates} onBeforeAi={snapshotBeforeAi} />}
              {tab === 'info' && <InfoTab page={page} userId={user?.id || 'demo'} onChange={applyUpdates} />}
              {tab === 'links' && <LinksTab page={page} onChange={applyUpdates} />}
              {tab === 'cv' && <CvTab page={page} onChange={applyUpdates} />}
              {tab === 'design' && <DesignTab page={page} onChange={applyUpdates} />}
              {tab === 'share' && <ShareCardPanel page={page} compact />}
            </section>
          </div>
        </div>

        <div
          className={`builder-preview-pane relative flex min-w-0 flex-col items-center overflow-hidden p-4 sm:p-6 lg:col-span-6 xl:col-span-7 ${
            mobilePane === 'editor' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="builder-preview-toolbar sticky top-0 z-20 mb-4 flex w-full max-w-[780px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="builder-live-dot h-2.5 w-2.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{isAr ? 'معاينة صفحتك' : 'Profile preview'}</p>
                <p className="hidden truncate text-xs text-slate-500 sm:block">
                  {isAr ? 'تتحدث مع تعديلاتك' : 'Updates as you edit'}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <div className="builder-device-switch" role="group" aria-label={isAr ? 'حجم المعاينة' : 'Preview size'}>
                <button type="button" onClick={() => setPreviewDevice('mobile')} aria-pressed={previewDevice === 'mobile'} className="builder-device-button">
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                  <span>{t.previewMobile}</span>
                </button>
                <button type="button" onClick={() => setPreviewDevice('desktop')} aria-pressed={previewDevice === 'desktop'} className="builder-device-button">
                  <Monitor className="h-4 w-4" aria-hidden="true" />
                  <span>{t.previewDesktop}</span>
                </button>
              </div>
              <a href={`/${page.username}`} target="_blank" rel="noopener noreferrer" className="builder-open-page" aria-label={isAr ? 'فتح الصفحة العامة في نافذة جديدة' : 'Open public profile in a new tab'}>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
          {(page.language_mode ?? 'ar') === 'bilingual' && (
            <div className="mb-4 flex rounded-xl border border-slate-200 bg-white p-1">
              {(['ar', 'en'] as const).map((localeMode) => (
                <button
                  key={localeMode}
                  type="button"
                  onClick={() => setPreviewLocale(localeMode)}
                  aria-pressed={previewLocale === localeMode}
                  className={`min-h-10 rounded-lg px-4 text-sm font-medium ${previewLocale === localeMode ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  {localeMode === 'ar' ? 'AR' : 'EN'}
                </button>
              ))}
            </div>
          )}
          {previewDevice === 'mobile' ? (
            <div className="builder-device-frame relative my-auto w-full max-w-[390px] rounded-[2rem] border p-2">
              <div className="mx-auto mb-2 h-1.5 w-16 rounded-full bg-slate-300" />
              <div className="builder-device-screen overflow-y-auto rounded-[1.5rem] bg-white">
                <ProfileRenderer page={page} compact displayLocale={previewLocale} onOpenShare={() => setTab('share')} />
              </div>
            </div>
          ) : (
            <div className="builder-desktop-frame my-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div dir="ltr" className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="ms-3 flex-1 truncate rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-mono text-slate-600">
                  {publicHost}/{page.username}
                </span>
              </div>
              <div className="max-h-[650px] overflow-y-auto">
                <ProfileRenderer page={page} compact displayLocale={previewLocale} onOpenShare={() => setTab('share')} />
              </div>
            </div>
          )}
        </div>

      </main>
      <div className="builder-mobile-toggle fixed inset-x-3 z-40 mx-auto grid max-w-sm grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 lg:hidden">
        <button type="button" onClick={() => setMobilePane('editor')} aria-pressed={mobilePane === 'editor'} className={`min-h-11 rounded-xl px-3 text-sm font-medium transition-colors ${mobilePane === 'editor' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
          {t.editorTab}
        </button>
        <button type="button" onClick={() => setMobilePane('preview')} aria-pressed={mobilePane === 'preview'} className={`min-h-11 rounded-xl px-3 text-sm font-medium transition-colors ${mobilePane === 'preview' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
          {t.previewTab}
        </button>
      </div>
    </div>
  );
};
