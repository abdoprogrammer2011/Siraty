import React from 'react';
import { Crown, Sparkles } from 'lucide-react';
import { FONT_OPTIONS, THEMES } from '../../data/themes';
import {
  AvatarShape,
  BgPattern,
  ButtonShadow,
  ButtonStyle,
  CardStyle,
  CoverStyle,
  DesignConfig,
  HeaderLayout,
  LinkMotion,
  SiratyPage,
  SocialBarStyle,
  SpacingScale,
  TextScale,
  resolveDesignConfig,
} from '../../types/siraty';
import { useI18n } from '../../lib/i18n';
import { useAuth } from '../../contexts/AuthContext';

interface DesignTabProps {
  page: SiratyPage;
  onChange: (updates: Partial<SiratyPage>) => void;
}

const ACCENT_SWATCHES = [
  '#059669',
  '#0284c7',
  '#7c3aed',
  '#e11d48',
  '#ea580c',
  '#d97706',
  '#0d9488',
  '#0f172a',
];

export const DesignTab: React.FC<DesignTabProps> = ({ page, onChange }) => {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const { user } = useAuth();
  const isPro = user?.plan === 'pro';
  const cfg = resolveDesignConfig(page.design_config);

  const patchDesign = (patch: Partial<DesignConfig>) => {
    onChange({ design_config: { ...cfg, ...patch } });
  };

  return (
    <div className="space-y-6 pb-6">
      {/* 12 Curated Themes */}
      <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        {THEMES.some((theme) => theme.isPro) && user?.plan !== 'pro' && (
          <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
            {isAr
              ? 'بعض التصاميم مخصصة لـ Pro. طوّر اشتراكك للوصول إليها أو عدّل اختيارك.'
              : 'Some themes are for Pro. Upgrade to unlock them or choose a free theme.'}
          </div>
        )}
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-extrabold text-slate-900">
            {isAr ? `الثيمات والتصميمات (${THEMES.length} شكل)` : `Curated Themes (${THEMES.length})`}
          </h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
            <Sparkles className="h-3 w-3" /> Pro & Free
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {THEMES.map((theme) => {
            const active = page.theme_id === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  if (theme.isPro && !isPro) return;
                  onChange({ theme_id: theme.id, accent_color: null, design_config: { ...cfg, custom_bg: null } });
                }}
                disabled={theme.isPro && !isPro}
                className={`relative flex items-center gap-2.5 rounded-xl border p-2.5 text-start transition-all ${
                  active
                    ? 'border-emerald-600 bg-white ring-2 ring-emerald-200 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                } ${theme.isPro && !isPro ? 'opacity-60' : ''}`}
              >
                <span
                  className="h-9 w-9 shrink-0 rounded-lg shadow-inner border border-black/10"
                  style={{ background: theme.swatch }}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 text-[11px] font-extrabold text-slate-900 truncate">
                    {isAr ? theme.nameAr : theme.nameEn}
                    {theme.isPro && <Crown className="h-3 w-3 text-amber-500 shrink-0" />}
                  </span>
                  <span className="block text-[10px] font-semibold text-slate-500">
                    {theme.isDark ? (isAr ? 'داكن' : 'Dark') : isAr ? 'فاتح' : 'Light'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Colors */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-800">
              {isAr ? 'اللون المميز (Accent Color)' : 'Custom Accent Color'}
            </h3>
            {page.accent_color && (
              <button
                type="button"
                onClick={() => onChange({ accent_color: null })}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-900"
              >
                {isAr ? 'إعادة ضبط' : 'Reset'}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                onClick={() => onChange({ accent_color: c })}
                className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 ${
                  page.accent_color === c ? 'border-slate-900 scale-110 ring-2 ring-slate-200' : 'border-white shadow'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
            <label
              className="inline-flex h-7 items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 px-2.5 text-[10px] font-bold text-slate-700 cursor-pointer hover:bg-slate-100"
              title={isAr ? 'اختر أي لون' : 'Pick any color'}
            >
              <input
                type="color"
                value={page.accent_color || '#059669'}
                onChange={(e) => onChange({ accent_color: e.target.value })}
                className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
              />
              <span>{isAr ? 'مخصص' : 'Custom'}</span>
            </label>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-800">
              {isAr ? 'خلفية مخصصة (لون واحد)' : 'Custom Background Override'}
            </h3>
            {cfg.custom_bg && (
              <button
                type="button"
                onClick={() => patchDesign({ custom_bg: null })}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-900"
              >
                {isAr ? 'إعادة ضبط' : 'Reset'}
              </button>
            )}
          </div>
          <label className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="color"
              value={cfg.custom_bg || '#f8fafc'}
              onChange={(e) => patchDesign({ custom_bg: e.target.value })}
              className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
            />
            <span dir="ltr" className="font-mono">{cfg.custom_bg || (isAr ? 'لون الثيم' : 'Theme default')}</span>
          </label>
        </div>
      </section>

      {/* Background Pattern & Cover */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div>
          <h3 className="mb-2 text-xs font-extrabold text-slate-800">
            {isAr ? 'نقش / باترن الخلفية' : 'Background Pattern'}
          </h3>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
            {(
              [
                ['none', isAr ? 'بدون' : 'None'],
                ['dots', isAr ? 'نقط' : 'Dots'],
                ['grid', isAr ? 'شبكة' : 'Grid'],
                ['waves', isAr ? 'موجات' : 'Waves'],
                ['glow', isAr ? 'توهج' : 'Glow'],
              ] as Array<[BgPattern, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => patchDesign({ bg_pattern: val })}
                className={`h-9 rounded-lg border text-[11px] font-bold transition-colors ${
                  cfg.bg_pattern === val
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-extrabold text-slate-800">
            {isAr ? 'شكل الغلاف العلوي (Cover)' : 'Header Cover Style'}
          </h3>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
            {(
              [
                ['strip', isAr ? 'شريط' : 'Strip'],
                ['gradient', isAr ? 'تدرج' : 'Gradient'],
                ['solid', isAr ? 'مصمت' : 'Solid'],
                ['image', isAr ? 'صورة' : 'Image'],
                ['none', isAr ? 'بدون' : 'None'],
              ] as Array<[CoverStyle, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => patchDesign({ cover_style: val })}
                className={`h-9 rounded-lg border text-[11px] font-bold transition-colors ${
                  cfg.cover_style === val
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {cfg.cover_style === 'image' && (
            <input
              type="url"
              dir="ltr"
              value={page.cover_url || ''}
              onChange={(e) => onChange({ cover_url: e.target.value })}
              placeholder="https://images.unsplash.com/..."
              className="mt-2 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs font-mono"
            />
          )}
        </div>
      </section>

      {/* Avatar & Header Layout */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div>
          <h3 className="mb-2 text-xs font-extrabold text-slate-800">
            {isAr ? 'شكل الصورة الشخصية' : 'Avatar Shape'}
          </h3>
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                ['circle', isAr ? 'دائرة' : 'Circle'],
                ['squircle', isAr ? 'ناعمة' : 'Squircle'],
                ['square', isAr ? 'مربع' : 'Square'],
                ['ring', isAr ? 'حلقة مضيئة' : 'Ringed'],
              ] as Array<[AvatarShape, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => patchDesign({ avatar_shape: val })}
                className={`h-9 rounded-lg border text-[11px] font-bold ${
                  cfg.avatar_shape === val
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <h3 className="mb-2 text-xs font-extrabold text-slate-800">
              {isAr ? 'تخطيط الرأس' : 'Header Layout'}
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['centered', isAr ? 'وسط' : 'Center'],
                  ['split', isAr ? 'جانبي' : 'Split'],
                ] as Array<[HeaderLayout, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => patchDesign({ header_layout: val })}
                  className={`h-9 rounded-lg border text-[11px] font-bold ${
                    cfg.header_layout === val
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-extrabold text-slate-800">
              {isAr ? 'شريط الأيقونات' : 'Social Icon Bar'}
            </h3>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['above', isAr ? 'أعلى' : 'Top'],
                  ['below', isAr ? 'أسفل' : 'End'],
                  ['hidden', isAr ? 'إخفاء' : 'Off'],
                ] as Array<[SocialBarStyle, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => patchDesign({ social_bar: val })}
                  className={`h-9 rounded-lg border text-[11px] font-bold ${
                    cfg.social_bar === val
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.avatar_glow}
              onChange={(e) => patchDesign({ avatar_glow: e.target.checked })}
              className="h-4 w-4 accent-emerald-600"
            />
            <span>{isAr ? 'توهج حول الصورة' : 'Avatar glow'}</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(cfg.show_verified_badge)}
              onChange={(e) => patchDesign({ show_verified_badge: e.target.checked })}
              className="h-4 w-4 accent-emerald-600"
            />
            <span>{isAr ? 'علامة التوثيق ✓' : 'Verified badge ✓'}</span>
          </label>
        </div>
      </section>

      {/* Buttons, Shadows & Motion */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div>
          <h3 className="mb-2 text-xs font-extrabold text-slate-800">
            {isAr ? 'شكل الأزرار' : 'Button Shape'}
          </h3>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ['rounded', isAr ? 'ناعم' : 'Rounded', 'rounded-xl'],
                ['pill', isAr ? 'كبسولة' : 'Pill', 'rounded-full'],
                ['sharp', isAr ? 'حاد' : 'Sharp', 'rounded-sm'],
                ['brutal', isAr ? 'بروتالي' : 'Brutal', 'rounded-lg border-2 border-slate-900'],
              ] as Array<[ButtonStyle, string, string]>
            ).map(([val, label, cls]) => (
              <button
                key={val}
                type="button"
                onClick={() => onChange({ button_style: val })}
                className={`h-9 border text-[11px] font-bold transition-colors ${cls} ${
                  page.button_style === val
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-extrabold text-slate-800">
            {isAr ? 'ستايل أزرار الروابط' : 'Link Card Style'}
          </h3>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ['solid', isAr ? 'مصمت' : 'Solid'],
                ['outline', isAr ? 'إطار' : 'Outline'],
                ['soft', isAr ? 'هادئ' : 'Soft'],
                ['glass', isAr ? 'زجاجي' : 'Glass'],
              ] as Array<[CardStyle, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => onChange({ card_style: val })}
                className={`h-9 rounded-lg border text-[11px] font-bold ${
                  page.card_style === val
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <h3 className="mb-2 text-xs font-extrabold text-slate-800">
              {isAr ? 'الظل (Shadow)' : 'Shadow'}
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['none', isAr ? 'بدون' : 'None'],
                  ['soft', isAr ? 'ناعم' : 'Soft'],
                  ['glow', isAr ? 'متوهج' : 'Glow'],
                  ['hard', isAr ? 'قوي' : 'Hard'],
                ] as Array<[ButtonShadow, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => patchDesign({ button_shadow: val })}
                  className={`h-8 rounded-lg border text-[11px] font-bold ${
                    cfg.button_shadow === val
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-extrabold text-slate-800">
              {isAr ? 'حركة التمرير' : 'Hover Motion'}
            </h3>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['none', isAr ? 'ثابت' : 'None'],
                  ['lift', isAr ? 'رفع' : 'Lift'],
                  ['scale', isAr ? 'تكبير' : 'Zoom'],
                ] as Array<[LinkMotion, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => patchDesign({ link_motion: val })}
                  className={`h-8 rounded-lg border text-[11px] font-bold ${
                    cfg.link_motion === val
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Typography, Spacing & Radius */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div>
          <h3 className="mb-2 text-xs font-extrabold text-slate-800">{isAr ? 'الخط' : 'Font Family'}</h3>
          <div className="grid grid-cols-2 gap-2">
            {FONT_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onChange({ font_family: f.id })}
                className={`${f.className} h-9 rounded-xl border text-xs font-bold transition-colors ${
                  page.font_family === f.id
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                {isAr ? f.labelAr : f.labelEn}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <h3 className="mb-2 text-xs font-extrabold text-slate-800">
              {isAr ? 'المسافات' : 'Spacing'}
            </h3>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['compact', isAr ? 'ضيق' : 'S'],
                  ['normal', isAr ? 'متوسط' : 'M'],
                  ['relaxed', isAr ? 'واسع' : 'L'],
                ] as Array<[SpacingScale, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => patchDesign({ spacing: val })}
                  className={`h-8 rounded-lg border text-[11px] font-bold ${
                    cfg.spacing === val
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-extrabold text-slate-800">
              {isAr ? 'حجم الخط' : 'Text Size'}
            </h3>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['sm', 'A-'],
                  ['md', 'A'],
                  ['lg', 'A+'],
                ] as Array<[TextScale, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => patchDesign({ text_scale: val })}
                  className={`h-8 rounded-lg border text-[11px] font-bold ${
                    cfg.text_scale === val
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-extrabold text-slate-800">
            {isAr ? 'استدارة البطاقة الرئيسية' : 'Main Card Corners'}
          </h3>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ['sm', isAr ? 'حادة' : 'Sharp'],
                ['md', isAr ? 'متوسطة' : 'Medium'],
                ['lg', isAr ? 'ناعمة' : 'Rounded'],
                ['xl', isAr ? 'منحنية جدًا' : 'Extra'],
              ] as Array<['sm' | 'md' | 'lg' | 'xl', string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => patchDesign({ card_radius: val })}
                className={`h-8 rounded-lg border text-[11px] font-bold ${
                  cfg.card_radius === val
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
