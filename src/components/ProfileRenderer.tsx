import React, { useEffect, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Briefcase,
  Check,
  Copy,
  ExternalLink,
  Globe,
  GraduationCap,
  Languages,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  Share2,
  Sparkles,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { getFontClass, getTheme } from '../data/themes';
import { Locale, SiratyPage, resolveDesignConfig } from '../types/siraty';
import { downloadVCard } from '../lib/cardGenerator';
import { PLATFORM_META, PlatformIcon } from './PlatformIcon';

interface ProfileRendererProps {
  page: SiratyPage;
  compact?: boolean;
  simulateResponsive?: boolean;
  onLinkClick?: (linkId: string, platform: string) => void;
  onOpenShare?: () => void;
  onActionEvent?: (eventType: 'whatsapp' | 'vcard') => void;
  displayLocale?: Locale;
}

export const ProfileRenderer: React.FC<ProfileRendererProps> = ({
  page,
  compact = false,
  simulateResponsive = false,
  onLinkClick,
  onOpenShare,
  onActionEvent,
  displayLocale,
}) => {
  const theme = getTheme(page.theme_id);
  const cfg = resolveDesignConfig(page.design_config);
  const accent = page.accent_color || theme.accent;
  const fontClass = getFontClass(page.font_family);
  const isAr = (displayLocale || page.default_locale || page.locale) === 'ar';
  const localeContent = page.translations?.[isAr ? 'ar' : 'en'];
  const alternateContent = page.translations?.[isAr ? 'en' : 'ar'];
  const displayName = localeContent?.display_name?.trim() || alternateContent?.display_name?.trim() || page.display_name;
  const headline = localeContent?.headline?.trim() || alternateContent?.headline?.trim() || page.headline;
  const bio = localeContent?.bio?.trim() || alternateContent?.bio?.trim() || page.bio;
  const location = localeContent?.location?.trim() || alternateContent?.location?.trim() || page.location;

  const [activeTab, setActiveTab] = useState<'bio' | 'cv'>(() =>
    page.mode === 'cv' || (page.mode === 'both' && cfg.default_link_view === 'portfolio') ? 'cv' : 'bio'
  );
  const [copiedTag, setCopiedTag] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(
      page.mode === 'cv' || (page.mode === 'both' && cfg.default_link_view === 'portfolio') ? 'cv' : 'bio'
    );
  }, [cfg.default_link_view, page.mode]);

  const effectiveTab: 'bio' | 'cv' =
    page.mode === 'bio' ? 'bio' : page.mode === 'cv' ? 'cv' : activeTab;

  const radiusClass =
    page.button_style === 'pill'
      ? 'rounded-full'
      : page.button_style === 'sharp'
      ? 'rounded-md'
      : page.button_style === 'brutal'
      ? 'rounded-xl'
      : 'rounded-2xl';

  const cardRadiusClass =
    cfg.card_radius === 'sm'
      ? 'rounded-lg'
      : cfg.card_radius === 'md'
      ? 'rounded-2xl'
      : cfg.card_radius === 'xl'
      ? 'rounded-[2.4rem]'
      : 'rounded-3xl';

  const avatarRadiusClass =
    cfg.avatar_shape === 'square'
      ? 'rounded-xl'
      : cfg.avatar_shape === 'squircle'
      ? 'rounded-[1.6rem]'
      : 'rounded-full';

  const patternClass =
    cfg.bg_pattern === 'dots'
      ? theme.isDark
        ? 'siraty-pattern-dots-dark'
        : 'siraty-pattern-dots'
      : cfg.bg_pattern === 'grid'
      ? theme.isDark
        ? 'siraty-pattern-grid-dark'
        : 'siraty-pattern-grid'
      : cfg.bg_pattern === 'waves'
      ? theme.isDark
        ? 'siraty-pattern-waves-dark'
        : 'siraty-pattern-waves'
      : '';

  const motionClass =
    cfg.link_motion === 'lift'
      ? 'hover:-translate-y-0.5'
      : cfg.link_motion === 'scale'
      ? 'hover:scale-[1.015]'
      : '';

  const linkGapClass =
    cfg.spacing === 'compact' ? 'space-y-2' : cfg.spacing === 'relaxed' ? 'space-y-4' : 'space-y-3';

  const titleSizeClass =
    cfg.text_scale === 'sm'
      ? compact ? 'text-lg' : 'text-xl sm:text-2xl'
      : cfg.text_scale === 'lg'
      ? compact ? 'text-2xl' : 'text-3xl sm:text-4xl'
      : compact ? 'text-xl' : 'text-2xl sm:text-3xl';
  const NameHeading = compact ? 'h2' : 'h1';
  const splitHeaderClass = cfg.header_layout === 'split'
    ? simulateResponsive
      ? 'profile-sim-header-split flex flex-col items-center text-center gap-4'
      : 'flex flex-col sm:flex-row sm:items-end sm:text-start items-center text-center gap-4'
    : 'flex flex-col items-center text-center';

  const getShadowCss = (highlighted?: boolean): string => {
    if (page.button_style === 'brutal' || cfg.button_shadow === 'hard') {
      return theme.isDark ? `4px 4px 0px ${accent}` : '4px 4px 0px #0f172a';
    }
    if (cfg.button_shadow === 'glow') {
      return highlighted ? `0 10px 24px -6px ${accent}99` : `0 6px 18px -6px ${accent}44`;
    }
    if (cfg.button_shadow === 'none') return 'none';
    return '0 2px 10px rgba(15, 23, 42, 0.06)';
  };

  const getLinkSurfaceStyle = (highlighted?: boolean): React.CSSProperties => {
    const brutalBorder = page.button_style === 'brutal';
    if (highlighted) {
      return {
        background: accent,
        color: theme.accentText,
        borderColor: brutalBorder ? '#0f172a' : accent,
        borderWidth: brutalBorder ? '2px' : '1px',
        boxShadow: getShadowCss(true),
      };
    }
    if (page.card_style === 'outline') {
      return {
        background: 'transparent',
        color: theme.textPrimary,
        borderColor: brutalBorder ? (theme.isDark ? accent : '#0f172a') : theme.isDark ? 'rgba(255,255,255,0.28)' : accent,
        borderWidth: brutalBorder ? '2px' : '1.5px',
        boxShadow: getShadowCss(false),
      };
    }
    if (page.card_style === 'soft') {
      return {
        background: theme.chipBg,
        color: theme.textPrimary,
        borderColor: brutalBorder ? '#0f172a' : 'transparent',
        borderWidth: brutalBorder ? '2px' : '1px',
        boxShadow: getShadowCss(false),
      };
    }
    if (page.card_style === 'glass') {
      return {
        background: theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.68)',
        color: theme.textPrimary,
        borderColor: theme.cardBorder,
        borderWidth: '1px',
        backdropFilter: 'blur(12px)',
        boxShadow: getShadowCss(false),
      };
    }
    return {
      background: theme.linkBg,
      color: theme.linkText,
      borderColor: brutalBorder ? (theme.isDark ? accent : '#0f172a') : theme.linkBorder,
      borderWidth: brutalBorder ? '2px' : '1px',
      boxShadow: getShadowCss(false),
    };
  };

  const copyValue = async (val: string, key: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedTag(key);
    setTimeout(() => setCopiedTag(null), 1600);
  };

  const enabledLinks = page.links.filter((l) => l.enabled);
  const waHref = page.whatsapp
    ? `https://wa.me/${page.whatsapp.replace(/[^\d]/g, '')}`
    : '';

  const renderSocialBar = () => {
    if (enabledLinks.length === 0) return null;
    return (
      <div className="flex flex-wrap items-center justify-center gap-2">
        {enabledLinks.slice(0, 6).map((lnk) => {
          const meta = PLATFORM_META[lnk.platform];
          return (
            <a
              key={`bar-${lnk.id}`}
              href={lnk.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={lnk.label}
              title={lnk.label}
              onClick={() => onLinkClick?.(lnk.id, lnk.platform)}
              className={`flex h-9 w-9 items-center justify-center border transition-transform hover:-translate-y-0.5 ${radiusClass}`}
              style={{
                borderColor: theme.cardBorder,
                background: theme.isDark ? 'rgba(255,255,255,0.06)' : '#ffffff',
                color: meta?.color || accent,
              }}
            >
              <PlatformIcon platform={lnk.platform} className="h-4 w-4" />
            </a>
          );
        })}
      </div>
    );
  };

  const coverHasHeight = cfg.cover_style === 'gradient' || cfg.cover_style === 'solid' || cfg.cover_style === 'image';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`${fontClass} relative w-full ${simulateResponsive ? 'profile-renderer-simulated' : ''} ${
        compact ? 'p-3' : 'min-h-[calc(100vh-140px)] py-8 px-4 sm:py-12'
      } transition-colors overflow-hidden`}
      style={{ background: cfg.custom_bg || theme.pageBg }}
    >
      {/* Optional pattern overlay */}
      {patternClass && (
        <div className={`pointer-events-none absolute inset-0 ${patternClass}`} aria-hidden="true" />
      )}

      {/* Optional ambient glow */}
      {cfg.bg_pattern === 'glow' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div
            className="absolute -top-24 start-1/4 h-72 w-72 rounded-full blur-3xl opacity-35"
            style={{ background: accent }}
          />
          <div
            className="absolute bottom-0 end-10 h-72 w-72 rounded-full blur-3xl opacity-25"
            style={{ background: theme.isDark ? '#38bdf8' : accent }}
          />
        </div>
      )}

      <article
        className={`print-only-card relative mx-auto w-full ${
          compact ? 'max-w-full' : 'max-w-2xl'
        } ${cardRadiusClass} border shadow-2xl overflow-hidden`}
        style={{
          background: theme.cardBg,
          borderColor: theme.cardBorder,
          backdropFilter: 'blur(16px)',
        }}
      >
        {/* Cover Header */}
        {cfg.cover_style === 'strip' && (
          <div className="h-2.5 w-full" style={{ background: accent }} />
        )}
        {cfg.cover_style === 'solid' && (
          <div className={`${compact ? 'h-20' : 'h-28'} w-full`} style={{ background: accent }} />
        )}
        {cfg.cover_style === 'gradient' && (
          <div
            className={`${compact ? 'h-20' : 'h-32'} w-full relative overflow-hidden`}
            style={{
              background: `linear-gradient(135deg, ${theme.canvasBgStart}, ${accent})`,
            }}
          >
            <div className="pointer-events-none absolute inset-0 opacity-20 siraty-pattern-dots-dark" />
          </div>
        )}
        {cfg.cover_style === 'image' && (
          <div
            className={`${compact ? 'h-24' : 'h-36'} w-full bg-cover bg-center relative`}
            style={{
              backgroundImage: page.cover_url
                ? `url(${page.cover_url})`
                : `linear-gradient(135deg, ${theme.canvasBgStart}, ${accent})`,
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />
          </div>
        )}

        <div className={`${compact ? 'p-5' : 'p-6 sm:p-8'} ${coverHasHeight ? '-mt-14 pt-0' : ''}`}>
          {/* Top Utility Bar */}
          {!compact && (
            <div
              className={`mb-4 flex items-center justify-between gap-2 no-print ${
                coverHasHeight ? 'pt-16 sm:pt-16' : ''
              }`}
            >
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                style={{ background: theme.chipBg, color: theme.chipText }}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {page.mode === 'bio'
                  ? isAr ? 'صفحة روابط' : 'Bio Link'
                  : page.mode === 'cv'
                  ? isAr ? 'سيرة ذاتية وبورتفوليو' : 'CV & Portfolio'
                  : isAr ? 'بايو + سيرة ذاتية' : 'Bio + CV'}
              </span>

              <div className="flex items-center gap-2">
                {effectiveTab === 'cv' && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-opacity hover:opacity-85"
                    style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">{isAr ? 'طباعة PDF' : 'Print PDF'}</span>
                  </button>
                )}
                {onOpenShare && (
                  <button
                    type="button"
                    onClick={onOpenShare}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold shadow-sm transition-transform hover:scale-[1.02]"
                    style={{ background: accent, color: theme.accentText }}
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isAr ? 'مشاركة وQR' : 'Share & QR'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Profile Header */}
          <header
            className={`${splitHeaderClass} ${coverHasHeight && compact ? 'pt-2' : ''}`}
          >
            <div
              className={`relative ${cfg.header_layout === 'centered' ? 'mb-3' : ''} ${avatarRadiusClass} p-1 shadow-lg shrink-0`}
              style={{
                background:
                  cfg.avatar_shape === 'ring'
                    ? `conic-gradient(from 0deg, ${accent}, #38bdf8, ${accent})`
                    : `linear-gradient(135deg, ${accent}, ${theme.isDark ? '#ffffff44' : '#0f172a22'})`,
                boxShadow: cfg.avatar_glow ? `0 12px 30px -8px ${accent}88` : undefined,
              }}
            >
              {page.avatar_url ? (
                <img
                  src={page.avatar_url}
                  alt={displayName}
                  className={`${compact ? 'h-20 w-20' : 'h-24 w-24 sm:h-28 sm:w-28'} ${avatarRadiusClass} object-cover bg-slate-100 border-2`}
                  style={{ borderColor: theme.cardBg }}
                />
              ) : (
                <div
                  className={`${compact ? 'h-20 w-20 text-2xl' : 'h-24 w-24 sm:h-28 sm:w-28 text-3xl'} flex items-center justify-center ${avatarRadiusClass} font-extrabold border-2`}
                  style={{ background: theme.chipBg, color: accent, borderColor: theme.cardBg }}
                >
                  {displayName.trim().split(/\s+/).slice(0,2).map((p)=>p[0]).join('').toUpperCase() || 'S'}
                </div>
              )}
              {page.availability && (
                <span
                  className="absolute bottom-1 end-1 h-4 w-4 rounded-full bg-emerald-500 ring-2"
                  style={{ borderColor: theme.cardBg }}
                  title={page.availability}
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <NameHeading
                className={`profile-sim-name min-w-0 max-w-full flex-wrap break-words [overflow-wrap:anywhere] ${titleSizeClass} font-extrabold tracking-tight inline-flex items-center gap-1.5 justify-center ${
                  cfg.header_layout === 'split' && !simulateResponsive ? 'sm:justify-start' : ''
                }`}
                style={{ color: theme.textPrimary }}
              >
                <span className="min-w-0 [overflow-wrap:anywhere]">{displayName}</span>
                {cfg.show_verified_badge && (
                  <BadgeCheck className="h-5 w-5 shrink-0" style={{ color: accent }} aria-label="Verified" />
                )}
              </NameHeading>

              {page.headline && (
                <p
                  className={`profile-sim-headline mt-1 ${compact ? 'text-xs' : 'text-sm sm:text-base'} font-semibold max-w-lg ${
                    cfg.header_layout === 'centered' ? 'mx-auto' : ''
                  }`}
                  style={{ color: accent }}
                >
                  {headline}
                </p>
              )}

              <div
                className={`profile-sim-location mt-2 flex flex-wrap items-center gap-2 text-xs font-medium ${
                  cfg.header_layout === 'split' && !simulateResponsive ? 'justify-center sm:justify-start' : 'justify-center'
                }`}
                style={{ color: theme.textSecondary }}
              >
                {page.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {location}
                  </span>
                )}
                {page.availability && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{ background: theme.chipBg, color: theme.chipText }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {page.availability}
                  </span>
                )}
              </div>
            </div>
          </header>

          {page.bio && (
            <p
              className={`profile-sim-bio mt-3.5 leading-relaxed ${compact ? 'text-xs' : 'text-sm'} ${
                cfg.header_layout === 'split' ? simulateResponsive ? 'text-center' : 'text-center sm:text-start' : 'text-center mx-auto max-w-lg'
              }`}
              style={{ color: theme.textSecondary }}
            >
              {bio}
            </p>
          )}

          {/* Social Bar ABOVE */}
          {cfg.social_bar === 'above' && enabledLinks.length > 0 && (
            <div className="mt-4">{renderSocialBar()}</div>
          )}

          {/* Quick Action Buttons */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 no-print">
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onActionEvent?.('whatsapp')}
                className={`inline-flex h-10 items-center gap-1.5 px-4 text-xs font-bold shadow-sm transition-transform hover:-translate-y-0.5 ${radiusClass}`}
                style={{ background: '#16a34a', color: '#ffffff' }}
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
              </a>
            )}
            {page.phone && (
              <a
                href={`tel:${page.phone.replace(/\s/g, '')}`}
                className={`inline-flex h-10 items-center gap-1.5 border px-3.5 text-xs font-bold transition-opacity hover:opacity-80 ${radiusClass}`}
                style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isAr ? 'اتصال' : 'Call'}</span>
              </a>
            )}
            {page.email && (
              <a
                href={`mailto:${page.email}`}
                className={`inline-flex h-10 items-center gap-1.5 border px-3.5 text-xs font-bold transition-opacity hover:opacity-80 ${radiusClass}`}
                style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isAr ? 'إيميل' : 'Email'}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                downloadVCard(page);
                onActionEvent?.('vcard');
              }}
              className={`inline-flex h-10 items-center gap-1.5 border px-3.5 text-xs font-bold transition-opacity hover:opacity-80 ${radiusClass}`}
              style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isAr ? 'حفظ الرقم' : 'Save Contact'}</span>
            </button>
          </div>

          {/* Hybrid Mode Switcher */}
          {page.mode === 'both' && (
            <div
              className="mt-6 grid grid-cols-2 gap-1 rounded-2xl p-1 border no-print"
              style={{
                background: theme.isDark ? 'rgba(0,0,0,0.28)' : 'rgba(15,23,42,0.05)',
                borderColor: theme.cardBorder,
              }}
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'bio'}
                onClick={() => setActiveTab('bio')}
                className="h-10 rounded-xl text-xs sm:text-sm font-bold transition-all"
                style={
                  effectiveTab === 'bio'
                    ? { background: accent, color: theme.accentText }
                    : { color: theme.textSecondary }
                }
              >
                {isAr ? 'الروابط والتواصل' : 'Bio Links'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'cv'}
                onClick={() => setActiveTab('cv')}
                className="h-10 rounded-xl text-xs sm:text-sm font-bold transition-all"
                style={
                  effectiveTab === 'cv'
                    ? { background: accent, color: theme.accentText }
                    : { color: theme.textSecondary }
                }
              >
                {isAr ? 'السيرة والمشاريع' : 'CV & Portfolio'}
              </button>
            </div>
          )}

          {/* BIO LINKS VIEW */}
          {effectiveTab === 'bio' && (
            <section className={`mt-6 ${linkGapClass}`} aria-label={isAr ? 'الروابط' : 'Links'}>
              {enabledLinks.map((lnk) => {
                const meta = PLATFORM_META[lnk.platform];
                return (
                  <a
                    key={lnk.id}
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onLinkClick?.(lnk.id, lnk.platform)}
                    className={`group flex w-full items-center gap-3.5 border px-4 py-3.5 transition-all duration-200 ${motionClass} ${radiusClass}`}
                    style={getLinkSurfaceStyle(lnk.highlight)}
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={
                        lnk.highlight
                          ? { background: 'rgba(255,255,255,0.2)', color: theme.accentText }
                          : { background: `${meta?.color || accent}1A`, color: meta?.color || accent }
                      }
                    >
                      <PlatformIcon platform={lnk.platform} className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 text-start">
                      <span className="block truncate text-sm font-bold">{lnk.label}</span>
                      {lnk.subtitle && <span className="block truncate text-xs opacity-75">{lnk.subtitle}</span>}
                    </span>
                    <ExternalLink
                      className="h-4 w-4 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </a>
                );
              })}

              {/* Egyptian Payment Copy Chips */}
              {(page.instapay || page.vodafone_cash) && (
                <div className={`pt-2 grid gap-2.5 ${simulateResponsive ? 'profile-sim-payment-grid' : 'sm:grid-cols-2'}`}>
                  {page.instapay && (
                    <button
                      type="button"
                      onClick={() => copyValue(page.instapay, 'instapay')}
                      className={`flex items-center justify-between gap-2 border px-3.5 py-2.5 text-start text-xs font-semibold transition-colors ${radiusClass}`}
                      style={{
                        borderColor: theme.cardBorder,
                        background: theme.isDark ? 'rgba(124,58,237,0.16)' : '#f5f3ff',
                        color: theme.textPrimary,
                      }}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Wallet className="h-4 w-4 shrink-0 text-violet-600" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block text-[10px] font-bold uppercase text-violet-600">InstaPay</span>
                          <span dir="ltr" className="block truncate font-mono text-xs">{page.instapay}</span>
                        </span>
                      </span>
                      {copiedTag === 'instapay' ? (
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Copy className="h-4 w-4 opacity-50 shrink-0" />
                      )}
                    </button>
                  )}
                  {page.vodafone_cash && (
                    <button
                      type="button"
                      onClick={() => copyValue(page.vodafone_cash, 'vodafone')}
                      className={`flex items-center justify-between gap-2 border px-3.5 py-2.5 text-start text-xs font-semibold transition-colors ${radiusClass}`}
                      style={{
                        borderColor: theme.cardBorder,
                        background: theme.isDark ? 'rgba(220,38,38,0.16)' : '#fef2f2',
                        color: theme.textPrimary,
                      }}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Phone className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block text-[10px] font-bold uppercase text-red-600">Vodafone Cash</span>
                          <span dir="ltr" className="block truncate font-mono text-xs">{page.vodafone_cash}</span>
                        </span>
                      </span>
                      {copiedTag === 'vodafone' ? (
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Copy className="h-4 w-4 opacity-50 shrink-0" />
                      )}
                    </button>
                  )}
                </div>
              )}

              {enabledLinks.length === 0 && (
                <p className="py-8 text-center text-sm opacity-60" style={{ color: theme.textSecondary }}>
                  {isAr ? 'لم يتم إضافة روابط بعد' : 'No links added yet'}
                </p>
              )}
            </section>
          )}

          {/* CV & PORTFOLIO VIEW */}
          {effectiveTab === 'cv' && (
            <div className="mt-6 space-y-6 text-start">
              {page.skills.length > 0 && (
                <section>
                  <h2 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold" style={{ color: theme.textPrimary }}>
                    <Sparkles className="h-4 w-4" style={{ color: accent }} aria-hidden="true" />
                    {isAr ? 'المهارات' : 'Skills'}
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {page.skills.map((skill, idx) => (
                      <span
                        key={`${skill}-${idx}`}
                        className="rounded-lg px-2.5 py-1 text-xs font-bold"
                        style={{ background: theme.chipBg, color: theme.chipText }}
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              {page.experiences.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold" style={{ color: theme.textPrimary }}>
                    <Briefcase className="h-4 w-4" style={{ color: accent }} aria-hidden="true" />
                    {isAr ? 'الخبرات العملية' : 'Experience'}
                  </h2>
                  <div className="space-y-3">
                    {page.experiences.map((exp) => (
                      <div
                        key={exp.id}
                        className="rounded-2xl border p-4"
                        style={{
                          borderColor: theme.cardBorder,
                          background: theme.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.02)',
                        }}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-extrabold" style={{ color: theme.textPrimary }}>{exp.role}</h3>
                            {exp.company && (
                              <p className="text-xs font-semibold" style={{ color: accent }}>{exp.company}</p>
                            )}
                          </div>
                          {exp.period && (
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                              style={{ background: theme.chipBg, color: theme.chipText }}
                            >
                              {exp.period}
                            </span>
                          )}
                        </div>
                        {exp.description && (
                          <p className="mt-2 text-xs leading-relaxed" style={{ color: theme.textSecondary }}>
                            {exp.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {page.projects.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold" style={{ color: theme.textPrimary }}>
                    <Globe className="h-4 w-4" style={{ color: accent }} aria-hidden="true" />
                    {isAr ? 'المشاريع والأعمال' : 'Portfolio & Projects'}
                  </h2>
                  <div className={`grid gap-3 ${compact ? `grid-cols-1 ${simulateResponsive ? 'profile-sim-project-grid' : ''}` : 'sm:grid-cols-2'}`}>
                    {page.projects.map((proj) => (
                      <div
                        key={proj.id}
                        className="flex flex-col rounded-2xl border p-4"
                        style={{
                          borderColor: theme.cardBorder,
                          background: theme.isDark ? 'rgba(255,255,255,0.04)' : '#ffffff',
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-extrabold" style={{ color: theme.textPrimary }}>{proj.title}</h3>
                          {proj.url && (
                            <a
                              href={proj.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={proj.title}
                              className="shrink-0 opacity-70 hover:opacity-100"
                              style={{ color: accent }}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}
                        </div>
                        {proj.description && (
                          <p className="mt-1.5 text-xs leading-relaxed flex-1" style={{ color: theme.textSecondary }}>
                            {proj.description}
                          </p>
                        )}
                        {proj.tags.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {proj.tags.map((tag, i) => (
                              <span
                                key={`${tag}-${i}`}
                                className="rounded-md px-2 py-0.5 text-[10px] font-bold"
                                style={{ background: theme.chipBg, color: theme.chipText }}
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {page.education.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold" style={{ color: theme.textPrimary }}>
                    <GraduationCap className="h-4 w-4" style={{ color: accent }} aria-hidden="true" />
                    {isAr ? 'التعليم' : 'Education'}
                  </h2>
                  <div className="space-y-2.5">
                    {page.education.map((ed) => (
                      <div
                        key={ed.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3"
                        style={{ borderColor: theme.cardBorder }}
                      >
                        <div>
                          <p className="text-sm font-bold" style={{ color: theme.textPrimary }}>{ed.degree}</p>
                          <p className="text-xs" style={{ color: theme.textSecondary }}>{ed.school}</p>
                        </div>
                        {ed.period && (
                          <span className="text-xs font-semibold" style={{ color: accent }}>{ed.period}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {(page.languages.length > 0 || page.certifications.length > 0) && (
                <div className={`grid gap-4 ${compact ? `grid-cols-1 ${simulateResponsive ? 'profile-sim-secondary-grid' : ''}` : 'sm:grid-cols-2'}`}>
                  {page.languages.length > 0 && (
                    <section>
                      <h2 className="mb-2 flex items-center gap-2 text-sm font-extrabold" style={{ color: theme.textPrimary }}>
                        <Languages className="h-4 w-4" style={{ color: accent }} aria-hidden="true" />
                        {isAr ? 'اللغات' : 'Languages'}
                      </h2>
                      <ul className="space-y-1.5">
                        {page.languages.map((lg) => (
                          <li key={lg.id} className="flex items-center justify-between text-xs">
                            <span className="font-bold" style={{ color: theme.textPrimary }}>{lg.name}</span>
                            <span style={{ color: theme.textSecondary }}>{lg.level}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {page.certifications.length > 0 && (
                    <section>
                      <h2 className="mb-2 flex items-center gap-2 text-sm font-extrabold" style={{ color: theme.textPrimary }}>
                        <Award className="h-4 w-4" style={{ color: accent }} aria-hidden="true" />
                        {isAr ? 'الشهادات' : 'Certifications'}
                      </h2>
                      <ul className="space-y-1.5">
                        {page.certifications.map((cert) => (
                          <li key={cert.id} className="text-xs">
                            <span className="font-bold block" style={{ color: theme.textPrimary }}>{cert.title}</span>
                            <span style={{ color: theme.textSecondary }}>
                              {[cert.issuer, cert.year].filter(Boolean).join(' • ')}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>
              )}

              {page.experiences.length === 0 &&
                page.projects.length === 0 &&
                page.education.length === 0 && (
                  <p className="py-6 text-center text-sm opacity-60" style={{ color: theme.textSecondary }}>
                    {isAr
                      ? 'استخدم أداة الذكاء الاصطناعي لرفع سيرتك الذاتية أو أضف خبراتك ومشاريعك من المحرر.'
                      : 'Use AI Builder to upload your CV or add your experience and projects in the editor.'}
                  </p>
                )}
            </div>
          )}

          {/* Social Bar BELOW */}
          {cfg.social_bar === 'below' && enabledLinks.length > 0 && (
            <div className="mt-6">{renderSocialBar()}</div>
          )}

          {/* Footer watermark */}
          {!page.hide_watermark && (
            <footer className="mt-8 pt-4 border-t text-center no-print" style={{ borderColor: theme.cardBorder }}>
              <a
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold opacity-85 hover:opacity-100 transition-opacity"
                style={{ background: theme.chipBg, color: theme.chipText }}
              >
                <span>{isAr ? 'صُنع بـ سيرتي • Siraty' : 'Made with Siraty • سيرتي'}</span>
              </a>
            </footer>
          )}
        </div>
      </article>
    </div>
  );
};
