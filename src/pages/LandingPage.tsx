import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Database,
  ExternalLink,
  Image as ImageIcon,
  Palette,
  QrCode,
  Wand2,
  Zap,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { SAMPLE_PROFILES } from '../data/sampleProfiles';
import { THEMES } from '../data/themes';
import { ProfileRenderer } from '../components/ProfileRenderer';
import { PageMode } from '../types/siraty';

export const LandingPage: React.FC = () => {
  const { t, locale, isRTL } = useI18n();
  const isAr = locale === 'ar';
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  const [heroMode, setHeroMode] = useState<PageMode>('both');
  const [heroTheme, setHeroTheme] = useState<string>('nile-emerald');
  const [billing, setBilling] = useState<'monthly' | 'annual'>('annual');

  const previewBase = isAr ? SAMPLE_PROFILES[0] : SAMPLE_PROFILES[2];
  const heroPreviewPage = {
    ...previewBase,
    mode: heroMode,
    theme_id: heroTheme,
    locale,
  };

  const features = [
    { icon: Wand2, title: t.feat1Title, desc: t.feat1Desc },
    { icon: Zap, title: t.feat2Title, desc: t.feat2Desc },
    { icon: ImageIcon, title: t.feat3Title, desc: t.feat3Desc },
    { icon: QrCode, title: t.feat4Title, desc: t.feat4Desc },
    { icon: Palette, title: t.feat5Title, desc: t.feat5Desc },
    { icon: Database, title: t.feat6Title, desc: t.feat6Desc },
  ];

  return (
    <main className="overflow-x-clip">
      {/* Hero Section */}
      <section className="hero-surface relative min-h-[calc(100vh-5rem)] border-b border-white/10 py-12 sm:py-16 lg:py-20">
        <div className="relative mx-auto flex min-h-full max-w-7xl items-center px-4 sm:px-6 lg:px-8">
          <div className="grid w-full items-center gap-12 lg:grid-cols-12 lg:gap-14">
            {/* Hero Copy */}
            <div className="lg:col-span-6 space-y-6 text-center lg:text-start animate-fade-up">
              <div className="glass-dark inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-emerald-100">
                <span className="h-2 w-2 rounded-full bg-emerald-300" aria-hidden="true" />
                <span>{t.heroBadge}</span>
              </div>

              <h1 className="text-4xl font-semibold leading-[1.22] text-white sm:text-5xl lg:text-[3.75rem]">
                {t.heroTitle1}{' '}
                <span className="text-emerald-300">
                  {t.heroTitleHighlight}
                </span>{' '}
                {t.heroTitle2}
              </h1>

              <p className="mx-auto max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg lg:mx-0">
                {t.heroSubtitle}
              </p>

              <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row lg:justify-start">
                <Link
                  to="/auth?mode=signup"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-300 px-7 text-sm font-semibold text-emerald-950 transition-colors hover:bg-emerald-200 sm:w-auto"
                >
                  <span>{t.heroCtaPrimary}</span>
                  <ArrowIcon className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#showcase"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 text-sm font-medium text-white transition-colors hover:bg-white/10 sm:w-auto"
                >
                  {t.heroCtaSecondary}
                </a>
              </div>

              <p className="text-xs font-medium text-slate-400">{t.heroProof}</p>

              {/* Quick Stats Strip */}
              <div className="flex flex-wrap items-center justify-center gap-6 pt-2 text-start lg:justify-start">
                {[
                  { num: '12+', label: isAr ? 'ثيم وتصميم جاهز' : 'Curated Themes' },
                  { num: 'AI', label: isAr ? 'قراءة وتحويل الـ CV' : 'Auto CV Builder' },
                  { num: '4K', label: isAr ? 'QR وكارت واتساب' : 'QR & WhatsApp Cards' },
                ].map((s) => (
                  <div key={s.label}>
                    <p className="text-xl font-semibold tabular-nums text-white">{s.num}</p>
                    <p className="text-[11px] font-medium text-slate-400">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Quick Live Customizer inside Hero */}
              <div className="pt-2 inline-flex flex-col items-center lg:items-start gap-3">
                <div className="glass-dark inline-flex rounded-2xl p-1">
                  {(
                    [
                      ['bio', t.modeBio],
                      ['cv', t.modeCv],
                      ['both', t.modeBoth],
                    ] as Array<[PageMode, string]>
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setHeroMode(mode)}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                        heroMode === mode ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {THEMES.slice(0, 8).map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      title={isAr ? theme.nameAr : theme.nameEn}
                      aria-label={isAr ? theme.nameAr : theme.nameEn}
                      onClick={() => setHeroTheme(theme.id)}
                      className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-105 ${
                        heroTheme === theme.id ? 'scale-110 border-white ring-2 ring-emerald-300/70' : 'border-white/30'
                      }`}
                      style={{ background: theme.swatch }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Interactive Phone Preview */}
            <div className="lg:col-span-6 flex justify-center">
              <div className="relative w-full max-w-[400px]">
                <div className="overflow-hidden rounded-[2.8rem] border-[9px] border-[#19251f] bg-[#19251f] shadow-[0_36px_90px_-28px_rgba(0,0,0,0.72)]">
                  <div className="mx-auto mb-1.5 mt-2 h-4 w-28 rounded-full bg-black/50" />
                  <div className="h-[600px] overflow-y-auto rounded-[2rem] bg-white">
                    <ProfileRenderer page={heroPreviewPage} compact />
                  </div>
                </div>

                {/* Floating Badges */}
                <div className="glass-dark absolute -bottom-3 -start-6 hidden items-center gap-2 rounded-2xl px-4 py-2.5 sm:flex">
                  <QrCode className="h-5 w-5 text-emerald-200" aria-hidden="true" />
                  <span className="text-xs font-medium text-white">
                    {isAr ? 'QR + كارت واتساب جاهز' : 'QR + WhatsApp Card'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="studio-grid py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center mb-14">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              {t.featuresTitle}
            </h2>
            <p className="mt-3 text-base text-slate-600">{t.featuresSubtitle}</p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <article
                  key={feat.title}
                  className="feature-card glass-surface rounded-3xl p-6"
                >
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-900/10 bg-emerald-50/70 text-emerald-800">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.desc}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Showcase */}
      <section id="showcase" className="border-t border-slate-200/70 bg-[#f7f9f7] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center mb-12">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              {t.showcaseTitle}
            </h2>
            <p className="mt-3 text-base text-slate-600">{t.showcaseSubtitle}</p>
          </div>

          <div className="grid gap-7 md:grid-cols-3">
            {SAMPLE_PROFILES.map((sample) => (
              <div
                key={sample.id}
                className="feature-card glass-surface flex flex-col overflow-hidden rounded-3xl"
              >
                <div className="h-72 overflow-hidden border-b border-slate-100 pointer-events-none">
                  <ProfileRenderer page={sample} compact />
                </div>
                <div className="flex items-center justify-between p-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-extrabold text-slate-900">{sample.display_name}</h3>
                    <p dir="ltr" className="truncate text-xs font-mono text-emerald-700">
                      /{sample.username}
                    </p>
                  </div>
                  <Link
                    to={`/${sample.username}`}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900"
                  >
                    <span>{t.viewPage}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-slate-200/70 bg-white py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              {t.pricingTitle}
            </h2>
            <p className="mt-3 text-base text-slate-600">{t.pricingSubtitle}</p>

            <div className="glass-surface mt-6 inline-flex rounded-2xl p-1 text-sm font-medium">
              <button
                type="button"
                onClick={() => setBilling('monthly')}
                className={`rounded-xl px-4 py-2 transition-colors ${
                  billing === 'monthly' ? 'rounded-xl bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                {t.monthly}
              </button>
              <button
                type="button"
                onClick={() => setBilling('annual')}
                className={`rounded-xl px-4 py-2 transition-colors ${
                  billing === 'annual' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                {t.annual}
              </button>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Free Tier */}
            <div className="glass-surface flex flex-col rounded-3xl p-8">
              <h3 className="text-xl font-semibold text-slate-900">{t.planFree}</h3>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold text-slate-900">{t.planFreePrice}</span>
                <span className="text-sm font-medium text-slate-500">{isAr ? '/ مدى الحياة' : '/ forever'}</span>
              </div>
              <ul className="mt-6 space-y-3 text-sm text-slate-700 flex-1">
                {t.freeFeatures.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/auth?mode=signup"
                className="mt-8 flex h-12 items-center justify-center rounded-2xl border border-slate-300 bg-white text-sm font-bold text-slate-900 hover:bg-slate-100 transition-colors"
              >
                {t.startFreeBtn}
              </Link>
            </div>

            {/* Pro Tier */}
            <div className="relative flex flex-col rounded-3xl border border-emerald-900/10 bg-[#10231a] p-8 text-white shadow-[0_24px_64px_rgba(16,35,26,0.2)]">
              <span className="absolute -top-3.5 end-6 rounded-full bg-emerald-700 px-3.5 py-1 text-xs font-semibold text-white">
                {t.popularBadge}
              </span>
              <h3 className="text-xl font-semibold text-white">{t.planPro}</h3>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-semibold text-emerald-200">
                  {billing === 'monthly' ? t.planProMonthly : t.planProAnnual}
                </span>
                <span className="text-sm font-medium text-slate-400">
                  {billing === 'monthly' ? t.perMonth : t.perYear}
                </span>
              </div>
              <ul className="mt-6 flex-1 space-y-3 text-sm text-slate-200">
                {t.proFeatures.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link
                to="/dashboard"
                className="mt-8 flex h-12 items-center justify-center rounded-xl bg-emerald-300 text-sm font-semibold text-emerald-950 transition-colors hover:bg-emerald-200"
              >
                {t.upgradeProBtn}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
