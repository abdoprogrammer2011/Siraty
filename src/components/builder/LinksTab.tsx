import React from 'react';
import { ArrowDown, ArrowUp, Plus, Star, Trash2 } from 'lucide-react';
import { LinkPlatform, Locale, ProfileLink, SiratyPage } from '../../types/siraty';
import { useI18n } from '../../lib/i18n';
import { PLATFORM_META, PlatformIcon } from '../PlatformIcon';

interface LinksTabProps {
  page: SiratyPage;
  onChange: (updates: Partial<SiratyPage>) => void;
}

const QUICK_PLATFORMS: LinkPlatform[] = [
  'whatsapp',
  'instagram',
  'tiktok',
  'facebook',
  'linkedin',
  'youtube',
  'github',
  'behance',
  'instapay',
  'vodafone_cash',
  'maps',
  'website',
];

export const LinksTab: React.FC<LinksTabProps> = ({ page, onChange }) => {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const defaultLinkView = page.mode === 'cv'
    ? 'portfolio'
    : page.mode === 'bio'
      ? 'bio'
      : page.design_config?.default_link_view || 'bio';

  const addLink = (platform: LinkPlatform) => {
    const meta = PLATFORM_META[platform];
    const next: ProfileLink = {
      id: `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      platform,
      label: isAr ? meta.labelAr : meta.labelEn,
      subtitle: '',
      url: meta.placeholder,
      enabled: true,
      highlight: false,
      clicks: 0,
    };
    onChange({ links: [...page.links, next] });
  };

  const updateLink = (id: string, patch: Partial<ProfileLink>) => {
    onChange({ links: page.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  };

  const updateLinkTranslation = (language: Locale, id: string, field: 'label' | 'subtitle', value: string) => {
    onChange({
      translations: {
        ...page.translations,
        [language]: {
          ...page.translations?.[language],
          links: {
            ...page.translations?.[language]?.links,
            [id]: { ...page.translations?.[language]?.links?.[id], [field]: value },
          },
        },
      },
    });
  };

  const removeLink = (id: string) => {
    onChange({ links: page.links.filter((l) => l.id !== id) });
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= page.links.length) return;
    const arr = [...page.links];
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
    onChange({ links: arr });
  };

  return (
    <div className="space-y-5">
      <label className="block rounded-2xl border border-slate-200 bg-white p-4">
        <span className="block text-sm font-semibold text-slate-800">
          {isAr ? 'الصفحة الافتراضية عند فتح الرابط' : 'Default view when opening the profile link'}
        </span>
        <select
          value={defaultLinkView}
          disabled={page.mode !== 'both'}
          onChange={(event) => onChange({
            design_config: {
              ...page.design_config,
              default_link_view: event.target.value as 'bio' | 'portfolio',
            },
          })}
          className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="bio">{isAr ? 'النبذة والروابط' : 'Bio and links'}</option>
          <option value="portfolio">{isAr ? 'السيرة الذاتية والأعمال' : 'CV and portfolio'}</option>
        </select>
        <span className="mt-2 block text-xs text-slate-500">
          {page.mode === 'both'
            ? isAr ? 'الرابط العام يفتح هذا العرض مباشرة' : 'The public profile link opens this view directly'
            : isAr ? 'غيّر نمط الصفحة إلى النبذة والسيرة الذاتية لتحديد العرض الافتراضي' : 'Set the page mode to Bio and CV to choose the default view'}
        </span>
      </label>

      <div>
        <p className="mb-2 text-xs font-bold text-slate-700">
          {isAr ? 'إضافة سريعة لمنصة' : 'Quick add platform'}
        </p>
        <div className="flex flex-wrap gap-2">
          {QUICK_PLATFORMS.map((pf) => {
            const meta = PLATFORM_META[pf];
            return (
              <button
                key={pf}
                type="button"
                onClick={() => addLink(pf)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 transition-colors"
              >
                <PlatformIcon platform={pf} className="h-3.5 w-3.5" />
                <span>{isAr ? meta.labelAr : meta.labelEn}</span>
                <Plus className="h-3 w-3 opacity-50" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        {page.links.map((lnk, idx) => (
          <div
            key={lnk.id}
            className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PlatformIcon platform={lnk.platform} className="h-4 w-4 text-emerald-700" />
                <select
                  value={lnk.platform}
                  onChange={(e) => updateLink(lnk.id, { platform: e.target.value as LinkPlatform })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-slate-700"
                >
                  {(Object.keys(PLATFORM_META) as LinkPlatform[]).map((p) => (
                    <option key={p} value={p}>
                      {isAr ? PLATFORM_META[p].labelAr : PLATFORM_META[p].labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateLink(lnk.id, { highlight: !lnk.highlight })}
                  title={isAr ? 'تمييز الرابط' : 'Highlight'}
                  aria-label={isAr ? 'تمييز الرابط' : 'Highlight'}
                  className={`rounded-lg p-1.5 ${
                    lnk.highlight ? 'bg-amber-100 text-amber-600' : 'text-slate-400 hover:bg-slate-100'
                  }`}
                >
                  <Star className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, -1)}
                  disabled={idx === 0}
                  aria-label="Move up"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, 1)}
                  disabled={idx === page.links.length - 1}
                  aria-label="Move down"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <input
                  type="checkbox"
                  checked={lnk.enabled}
                  onChange={(e) => updateLink(lnk.id, { enabled: e.target.checked })}
                  aria-label={isAr ? 'تفعيل الرابط' : 'Enable link'}
                  className="mx-1 h-4 w-4 accent-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => removeLink(lnk.id)}
                  aria-label={isAr ? 'حذف' : 'Delete'}
                  className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={lnk.label}
                onChange={(e) => updateLink(lnk.id, { label: e.target.value })}
                placeholder={isAr ? 'عنوان الزر' : 'Button title'}
                className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="text"
                value={lnk.subtitle || ''}
                onChange={(e) => updateLink(lnk.id, { subtitle: e.target.value })}
                placeholder={isAr ? 'وصف صغير (اختياري)' : 'Subtitle (optional)'}
                className="h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-700 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {(['ar', 'en'] as const).map((language) => (
                <label key={language} className="text-[11px] font-semibold text-slate-500">
                  {language === 'ar' ? 'عنوان الزر · العربية' : 'Button title · English'}
                  <input
                    type="text"
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                    value={page.translations?.[language]?.links?.[lnk.id]?.label || ''}
                    onChange={(event) => updateLinkTranslation(language, lnk.id, 'label', event.target.value)}
                    className={`mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs ${language === 'ar' ? 'font-profile-cairo' : 'font-profile-inter'}`}
                  />
                </label>
              ))}
            </div>

            <input
              type="text"
              dir="ltr"
              value={lnk.url}
              onChange={(e) => updateLink(lnk.id, { url: e.target.value })}
              placeholder="https://..."
              className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs font-mono text-slate-700 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        ))}
      </div>
    </div>
  );
};
