import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Monitor,
  Palette,
  QrCode,
  Save,
  Smartphone,
  Sparkles,
  User,
} from 'lucide-react';
import { SiratyPage } from '../types/siraty';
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
  const { user } = useAuth();
  const { t, locale, isRTL } = useI18n();
  const isAr = locale === 'ar';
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
  useEffect(() => {
    if (!page) return;
    const timer = window.setInterval(() => {
      void savePage(page).then((saved) => {
        setSavedFlag(true);
        setPage(saved);
        window.setTimeout(() => setSavedFlag(false), 1200);
      }).catch((error) => setSaveError(error instanceof Error ? error.message : 'Auto-save failed'));
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [page]);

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
      if (snapshot.page) setPage(snapshot.page);
    } catch {
      setSaveError('Could not restore the previous snapshot');
    }
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!user) return;
      setLoading(true);
      try {
        if (pageId) {
          const found = await getPageById(pageId);
          if (active && found) {
            setPage(found);
            return;
          }
        }
        const existing = await listUserPages(user.id, locale);
        if (existing.length > 0 && active) {
          setPage(existing[0]);
          if (!pageId) navigate(`/builder/${existing[0].id}`, { replace: true });
        } else {
          const created = await createNewPage(user.id, locale);
          if (active) {
            setPage(created);
            navigate(`/builder/${created.id}`, { replace: true });
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [pageId, user, locale, navigate]);

  const applyUpdates = (updates: Partial<SiratyPage>) => {
    setPage((prev) => (prev ? { ...prev, ...updates } : prev));
    setSavedFlag(false);
    setSaveError(null);
  };

  const handleSave = async () => {
    if (!page) return;
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await savePage(page);
      setPage(saved);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2400);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save');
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
    <div className="studio-grid flex min-h-[calc(100vh-4rem)] flex-col">
      {/* Studio Top Bar */}
      <div className="glass-surface sticky top-16 z-30 border-x-0 border-t-0 px-4 py-2.5">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/dashboard"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/60 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-white"
            >
              <BackArrow className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.builderBack}</span>
            </Link>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{page.display_name}</p>
              <p dir="ltr" className="truncate text-[11px] font-mono text-emerald-700">
                /{page.username}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`/${page.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden h-9 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/60 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-white sm:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{t.viewPage}</span>
            </a>

            {page && localStorage.getItem(`siraty-ai-snapshot-${page.id}`) && (
              <button type="button" onClick={restoreAiSnapshot} className="hidden h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 sm:inline-flex">
                {isAr ? 'استعادة نسخة AI' : 'Restore AI snapshot'}
              </button>
            )}

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-extrabold text-white shadow-sm transition-colors ${
                savedFlag ? 'bg-emerald-900' : 'bg-emerald-800 hover:bg-emerald-900'
              } disabled:opacity-60`}
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : savedFlag ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{saving ? t.saving : savedFlag ? t.saved : t.saveBtn}</span>
            </button>
          </div>
        </div>

        {saveError && (
          <p className="mx-auto mt-1.5 max-w-[1600px] text-xs font-semibold text-red-600" role="alert">
            {saveError}
          </p>
        )}

        {/* Mobile pane switcher */}
        <div className="glass-surface mt-2.5 grid grid-cols-2 gap-1 rounded-xl p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane('editor')}
            className={`h-9 rounded-lg text-xs font-bold ${
              mobilePane === 'editor' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            {t.editorTab}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            className={`h-9 rounded-lg text-xs font-bold ${
              mobilePane === 'preview' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            {t.previewTab}
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="mx-auto grid w-full max-w-[1600px] flex-1 lg:grid-cols-12">
        {/* Editor Pane */}
        <div
          className={`glass-surface flex flex-col border-e border-slate-200/70 lg:col-span-6 xl:col-span-5 ${
            mobilePane === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Tab Strip */}
          <nav
            className="glass-flyout flex gap-1 overflow-x-auto border-x-0 border-t-0 px-2 pt-2"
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
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-t-xl border-b-2 px-3 py-2.5 text-xs font-bold transition-colors ${
                    active
                      ? 'border-transparent bg-slate-900 text-white'
                      : 'border-transparent text-slate-600 hover:bg-white/70 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Tab Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 lg:max-h-[calc(100vh-10.5rem)]">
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
          className={`flex flex-col items-center p-4 sm:p-6 lg:col-span-6 xl:col-span-7 ${
            mobilePane === 'editor' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="glass-surface mb-4 inline-flex items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                previewDevice === 'mobile' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-white/70'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>{t.previewMobile}</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                previewDevice === 'desktop' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-white/70'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>{t.previewDesktop}</span>
            </button>
          </div>

          {previewDevice === 'mobile' ? (
            <div className="w-full max-w-[390px] rounded-[2.6rem] border-[8px] border-slate-900 bg-slate-900 shadow-2xl overflow-hidden">
              <div className="mx-auto mt-2 mb-1.5 h-4 w-24 rounded-full bg-slate-800" />
              <div className="h-[640px] overflow-y-auto rounded-[1.9rem] bg-white">
                <ProfileRenderer page={page} compact onOpenShare={() => setTab('share')} />
              </div>
            </div>
          ) : (
            <div className="w-full max-w-3xl rounded-2xl border border-slate-300 bg-white shadow-2xl overflow-hidden">
              <div dir="ltr" className="flex items-center gap-2 border-b border-slate-200 bg-slate-100 px-4 py-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <span className="ms-3 flex-1 truncate rounded-md bg-white px-3 py-1 text-[11px] font-mono text-slate-600 border border-slate-200">
                  siraty.app/{page.username}
                </span>
              </div>
              <div className="max-h-[650px] overflow-y-auto">
                <ProfileRenderer page={page} compact onOpenShare={() => setTab('share')} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
