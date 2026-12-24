import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Languages,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  QrCode,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { getFontClass, getTheme } from '../data/themes';
import { Locale, ProjectItem, SiratyPage } from '../types/siraty';
import { buildProfileUrl } from '../lib/supabase';
import { PLATFORM_META, PlatformIcon } from './PlatformIcon';

type CvSection = 'experience' | 'projects' | 'education' | 'certifications' | 'skills';
type ProfileEvent = 'whatsapp' | 'vcard';

interface PublicProfileViewProps {
  page: SiratyPage;
  displayLocale: Locale;
  onDisplayLocaleChange: (locale: Locale) => void;
  onOpenShare: () => void;
  onLinkClick: (linkId: string, platform: string) => void;
  onActionEvent: (eventType: ProfileEvent) => void;
}

const safeHref = (value: string): string | null => {
  if (!value.trim() || /[\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value, window.location.origin);
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

const imageUrl = (value: string | undefined): string | null => {
  if (!value) return null;
  if (/^https:\/\//i.test(value) || /^data:image\/(?:png|jpe?g|webp|avif);base64,/i.test(value)) {
    return value;
  }
  return null;
};

const linkDestination = (value: string): string => {
  const href = safeHref(value);
  if (!href) return '';
  try {
    const url = new URL(href);
    if (url.hostname) {
      return `${url.hostname.replace(/^www\./i, '')}${url.pathname === '/' ? '' : url.pathname}`;
    }
    return url.href.replace(/^(mailto:|tel:)/i, '');
  } catch {
    return href;
  }
};

const getDefaultProfileView = (page: SiratyPage): 'bio' | 'cv' =>
  page.mode === 'cv'
    ? 'cv'
    : page.mode === 'bio'
      ? 'bio'
      : page.design_config?.default_link_view === 'portfolio'
        ? 'cv'
        : 'bio';

export const PublicProfileView: React.FC<PublicProfileViewProps> = ({
  page,
  displayLocale,
  onDisplayLocaleChange,
  onOpenShare,
  onLinkClick,
  onActionEvent,
}) => {
  const [view, setView] = useState<'bio' | 'cv' | 'card'>(() => getDefaultProfileView(page));
  const [cvSection, setCvSection] = useState<CvSection>('experience');
  const [projectFilter, setProjectFilter] = useState('all');
  const [copied, setCopied] = useState(false);
  const [copiedPayment, setCopiedPayment] = useState(false);
  const [dockVisible, setDockVisible] = useState(false);
  const [lightboxProject, setLightboxProject] = useState<ProjectItem | null>(null);
  const projectDialogRef = useRef<HTMLDialogElement>(null);
  const isAr = displayLocale === 'ar';
  if (page.maintenance) {
    return (
      <main dir={isAr ? 'rtl' : 'ltr'} className="grid min-h-[70vh] place-items-center bg-slate-950 p-6 text-center text-white">
        <section className="max-w-md rounded-3xl border border-white/15 bg-white/10 p-8 backdrop-blur-md">
          <h1 className="text-2xl font-bold">{isAr ? 'الصفحة متاحة قريبًا' : 'This page is taking a short break'}</h1>
          <p className="mt-3 leading-7 text-slate-200">
            {page.maintenance_message || (isAr ? 'المالك يحدّث الصفحة حاليًا. يرجى المحاولة لاحقًا.' : 'The owner is updating this page. Please try again later.')}
          </p>
        </section>
      </main>
    );
  }
  const theme = getTheme(page.theme_id);
  const accent = page.accent_color || theme.accent;
  const fontClass = isAr
    ? getFontClass(page.font_family === 'tajawal' || page.font_family === 'ibm' ? page.font_family : 'cairo')
    : page.font_family === 'grotesk' ? 'font-profile-grotesk' : 'font-profile-inter';
  const currentTranslations = page.translations?.[displayLocale];
  const alternativeTranslations = page.translations?.[displayLocale === 'ar' ? 'en' : 'ar'];
  const localized = (current: string | undefined, alternative: string | undefined, fallback: string) =>
    current?.trim() || alternative?.trim() || fallback;
  const displayName = localized(currentTranslations?.display_name, alternativeTranslations?.display_name, page.display_name);
  const headline = localized(currentTranslations?.headline, alternativeTranslations?.headline, page.headline);
  const bio = localized(currentTranslations?.bio, alternativeTranslations?.bio, page.bio);
  const location = localized(currentTranslations?.location, alternativeTranslations?.location, page.location);
  const availability = localized(currentTranslations?.availability, alternativeTranslations?.availability, page.availability);
  const whatsappCta = localized(
    currentTranslations?.whatsappCta,
    alternativeTranslations?.whatsappCta,
    isAr ? 'تواصل عبر واتساب' : 'Contact on WhatsApp'
  );
  const profileUrl = buildProfileUrl(page.username);
  const enabledLinks = page.links.filter((link) => link.enabled && safeHref(link.url));
  const whatsappLink = enabledLinks.find((link) => link.platform === 'whatsapp');
  const whatsappHref = page.whatsapp
    ? `https://wa.me/${page.whatsapp.replace(/\D/g, '')}`
    : whatsappLink?.url ?? '';
  const visibleCvSections = useMemo(
    () =>
      [
        { id: 'experience' as const, label: isAr ? 'الخبرة' : 'Experience', visible: page.experiences.length > 0 },
        { id: 'projects' as const, label: isAr ? 'المشاريع' : 'Projects', visible: page.projects.length > 0 },
        { id: 'education' as const, label: isAr ? 'التعليم' : 'Education', visible: page.education.length > 0 },
        {
          id: 'certifications' as const,
          label: isAr ? 'الشهادات' : 'Certificates',
          visible: page.certifications.length > 0,
        },
        { id: 'skills' as const, label: isAr ? 'المهارات' : 'Skills', visible: page.skills.length > 0 },
      ].filter((section) => section.visible),
    [isAr, page.certifications.length, page.education.length, page.experiences.length, page.projects.length, page.skills.length]
  );
  const projectTags = useMemo(
    () => [...new Set(page.projects.flatMap((project) => project.tags).filter(Boolean))],
    [page.projects]
  );
  const visibleProjects =
    projectFilter === 'all'
      ? page.projects
      : page.projects.filter((project) => project.tags.includes(projectFilter));
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase();

  useEffect(() => {
    setView(getDefaultProfileView(page));
    setCvSection(
      page.experiences.length
        ? 'experience'
        : page.projects.length
          ? 'projects'
          : page.education.length
            ? 'education'
            : page.certifications.length
              ? 'certifications'
              : 'skills'
    );
    setProjectFilter('all');
    setLightboxProject(null);
  }, [
    page.id,
    page.mode,
    page.design_config?.default_link_view,
    page.experiences.length,
    page.projects.length,
    page.education.length,
    page.certifications.length,
    page.skills.length,
  ]);

  useEffect(() => {
    const updateDock = () => setDockVisible(window.scrollY > 220);
    updateDock();
    window.addEventListener('scroll', updateDock, { passive: true });
    return () => window.removeEventListener('scroll', updateDock);
  }, []);

  useEffect(() => {
    const dialog = projectDialogRef.current;
    if (!dialog) return;
    if (lightboxProject && !dialog.open) dialog.showModal();
    if (!lightboxProject && dialog.open) dialog.close();
  }, [lightboxProject]);

  useEffect(() => {
    const previousTitle = document.title;
    const previousCanonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const previousCanonicalHref = previousCanonical?.href || null;
    const previousJsonLd = document.getElementById('siraty-public-person-schema');
    const metaDefinitions = [
      ['property', 'og:title', page.noindex ? 'Siraty | سيرتي' : `${displayName} | Siraty`],
      ['property', 'og:description', page.noindex ? 'Create your professional profile on Siraty.' : bio || headline],
      ['property', 'og:type', 'profile'],
      ['property', 'og:url', profileUrl],
      ['property', 'og:site_name', 'Siraty | سيرتي'],
      ['name', 'description', page.noindex ? 'Siraty professional profile' : `${bio || headline || `${displayName} | Siraty`}`.slice(0, 300)],
      ['name', 'robots', page.noindex ? 'noindex, nofollow' : 'index, follow'],
      ['name', 'twitter:card', 'summary_large_image'],
      ['name', 'twitter:title', page.noindex ? 'Siraty | سيرتي' : `${displayName} | Siraty`],
      ['name', 'twitter:description', page.noindex ? 'Create your professional profile on Siraty.' : bio || headline],
      ['name', 'robots', page.noindex ? 'noindex, nofollow' : 'index, follow'],
    ] as const;
    const image = page.noindex ? `${window.location.origin}/og-default.svg` : [page.cover_url, page.avatar_url].find((candidate) => {
      if (!candidate) return false;
      try {
        return new URL(candidate).protocol === 'https:';
      } catch {
        return false;
      }
    }) || '';
    const allMetaDefinitions = [
      ...metaDefinitions,
      ['property', 'og:image', image ?? ''],
      ['property', 'og:image:alt', page.noindex ? 'Siraty | سيرتي' : `${displayName} | Siraty`],
      ['name', 'twitter:image', image ?? ''],
    ] as const;
    const previousMeta = allMetaDefinitions.map(([attribute, name]) => {
      const selector = `meta[${attribute}="${name}"]`;
      const element = document.head.querySelector<HTMLMetaElement>(selector);
      return { selector, element, content: element?.content ?? null };
    });

    for (const [attribute, name, content] of allMetaDefinitions) {
      const selector = `meta[${attribute}="${name}"]`;
      const element = document.head.querySelector<HTMLMetaElement>(selector) || document.head.appendChild(document.createElement('meta'));
      element.setAttribute(attribute, name);
      element.content = content;
    }
    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]') || document.head.appendChild(document.createElement('link'));
    canonical.rel = 'canonical';
    canonical.href = profileUrl;
    const jsonLdId = 'siraty-public-person-schema';
    if (!page.noindex) {
      const jsonLd = previousJsonLd || document.createElement('script');
      jsonLd.id = jsonLdId;
      jsonLd.setAttribute('type', 'application/ld+json');
      jsonLd.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: displayName,
        description: bio || headline,
        url: profileUrl,
        image: [page.avatar_url, page.cover_url].find((value) => value && /^https:/i.test(value)) || undefined,
      });
      if (!previousJsonLd) document.head.appendChild(jsonLd);
    } else {
      previousJsonLd?.remove();
    }
    document.title = page.noindex ? 'Siraty | سيرتي' : `${displayName} | سيرتي Siraty`;

    return () => {
      document.title = previousTitle;
      for (const item of previousMeta) {
        if (item.content === null) item.element?.remove();
        else if (item.element) item.element.content = item.content;
      }
      if (previousCanonical) {
        previousCanonical.href = previousCanonicalHref || '';
      } else {
        document.head.querySelector('link[rel="canonical"]')?.remove();
      }
      if (previousJsonLd) {
        document.head.appendChild(previousJsonLd);
      } else {
        document.getElementById('siraty-public-person-schema')?.remove();
      }
    };
  }, [bio, displayName, headline, page.avatar_url, page.bio, page.cover_url, page.display_name, page.headline, page.noindex, profileUrl]);

  const copyProfileUrl = async () => {
    await navigator.clipboard.writeText(profileUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const copyPayment = async (value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedPayment(true);
    window.setTimeout(() => setCopiedPayment(false), 1800);
  };

  const onWhatsApp = () => onActionEvent('whatsapp');
  const inAppBrowser = /Instagram|FBAN|FBAV|TikTok|WhatsApp|Snapchat/i.test(navigator.userAgent);
  const [fallbackAction, setFallbackAction] = useState<'contact' | 'print' | null>(null);
  const [fallbackCopied, setFallbackCopied] = useState(false);
  const contactSummary = [
    displayName,
    headline,
    page.phone && `${isAr ? 'الهاتف' : 'Phone'}: ${page.phone}`,
    page.email && `${isAr ? 'البريد' : 'Email'}: ${page.email}`,
    profileUrl,
  ].filter(Boolean).join('\n');
  const onSaveContact = async () => {
    if (inAppBrowser) {
      onActionEvent('vcard');
      setFallbackAction('contact');
      return;
    }
    try {
      const { downloadVCard } = await import('../lib/cardGenerator');
      downloadVCard(page);
      onActionEvent('vcard');
    } catch {
      onActionEvent('vcard');
      setFallbackAction('contact');
    }
  };
  const onPrint = () => {
    if (inAppBrowser) {
      setFallbackAction('print');
      return;
    }
    window.print();
  };
  const copyContactSummary = async () => {
    try {
      await navigator.clipboard.writeText(contactSummary);
      setFallbackCopied(true);
    } catch {
      const field = document.querySelector<HTMLTextAreaElement>('#contact-summary-fallback');
      field?.focus();
      field?.select();
    }
  };
  const cardStyle: React.CSSProperties = {
    background: theme.cardBg,
    borderColor: theme.cardBorder,
    color: theme.textPrimary,
  };
  const sectionTabs = (
    <nav
      className="flex gap-2 overflow-x-auto rounded-2xl border p-1.5"
      style={{ background: theme.isDark ? 'rgba(0,0,0,0.28)' : 'rgba(15,23,42,0.04)', borderColor: theme.cardBorder }}
      aria-label={isAr ? 'أقسام السيرة' : 'CV sections'}
      role="tablist"
    >
      {visibleCvSections.map((section) => (
        <button
          key={section.id}
          type="button"
          role="tab"
          aria-selected={cvSection === section.id}
          onClick={() => setCvSection(section.id)}
          className="min-h-10 shrink-0 rounded-xl px-3 text-xs font-semibold transition-colors"
          style={
            cvSection === section.id
              ? { background: accent, color: theme.accentText }
              : { color: theme.textSecondary }
          }
        >
          {section.label}
        </button>
      ))}
    </nav>
  );
  const profileTabs: Array<{ id: 'bio' | 'cv' | 'card'; label: string }> = [
    ...(page.mode !== 'cv' ? [{ id: 'bio' as const, label: isAr ? 'الروابط' : 'Links' }] : []),
    ...(page.mode !== 'bio' ? [{ id: 'cv' as const, label: isAr ? 'الأعمال' : 'Portfolio' }] : []),
    { id: 'card', label: isAr ? 'بطاقة التواصل' : 'Contact card' },
  ];

  return (
    <main
      dir={isAr ? 'rtl' : 'ltr'}
      lang={displayLocale}
      className={`public-profile-root ${fontClass} min-h-[100dvh] w-full max-w-[100vw] overflow-x-clip px-3 pb-24 pt-4 sm:px-6 sm:py-8 lg:pb-12`}
      style={{ background: page.design_config?.custom_bg || theme.pageBg }}
    >
      {page.design_config?.bg_pattern && page.design_config.bg_pattern !== 'none' && (
        <div
          className={`public-profile-pattern pointer-events-none fixed inset-0 ${
            page.design_config.bg_pattern === 'dots'
              ? theme.isDark
                ? 'siraty-pattern-dots-dark'
                : 'siraty-pattern-dots'
              : page.design_config.bg_pattern === 'grid'
                ? theme.isDark
                  ? 'siraty-pattern-grid-dark'
                  : 'siraty-pattern-grid'
                : page.design_config.bg_pattern === 'waves'
                  ? theme.isDark
                    ? 'siraty-pattern-waves-dark'
                    : 'siraty-pattern-waves'
                  : ''
          }`}
          aria-hidden="true"
        />
      )}

      <div className="public-profile-screen relative mx-auto flex w-full min-w-0 max-w-[1440px] flex-col gap-5 px-0 lg:grid lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)] lg:items-start lg:gap-6 xl:gap-8">
        <aside className="w-full min-w-0 lg:self-start">
          <section className="overflow-hidden rounded-3xl border shadow-sm" style={cardStyle}>
            <div
              className="relative h-32 overflow-hidden bg-cover bg-center sm:h-40 lg:h-32"
              style={{
                backgroundImage: imageUrl(page.cover_url)
                  ? `linear-gradient(180deg, transparent, rgba(0,0,0,.2)), url("${imageUrl(page.cover_url)}")`
                  : undefined,
                backgroundColor: imageUrl(page.cover_url) ? undefined : theme.isDark ? theme.canvasBgStart : accent,
              }}
            >
            </div>

            <div className="min-w-0 px-4 pb-5 sm:px-6 sm:pb-6">
              <div className="-mt-14 flex min-w-0 flex-col items-center text-center">
                <div
                  className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 text-2xl font-semibold shadow-sm"
                  style={{ background: theme.chipBg, borderColor: theme.cardBg, color: accent }}
                >
                  {imageUrl(page.avatar_url) ? (
                    <img
                      src={imageUrl(page.avatar_url) || undefined}
                      alt={displayName}
                      className="h-full w-full object-cover"
                      width={96}
                      height={96}
                    />
                  ) : (
                    initials || 'S'
                  )}
                  {availability && (
                    <span
                      className="absolute bottom-1 end-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500"
                      aria-label={isAr ? 'متاح' : 'Available'}
                    />
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2">
                  {(page.language_mode ?? 'ar') === 'bilingual' && (
                    <button
                      type="button"
                      onClick={() => onDisplayLocaleChange(isAr ? 'en' : 'ar')}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors hover:opacity-80"
                      style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                      aria-label={isAr ? 'Switch to English' : 'التبديل إلى العربية'}
                    >
                      <Languages className="h-4 w-4" aria-hidden="true" />
                      {isAr ? 'EN' : 'عربي'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenShare}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors hover:opacity-80"
                    style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                    aria-label={isAr ? 'فتح رمز QR والمشاركة' : 'Open QR and sharing'}
                  >
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mx-auto mt-4 max-w-3xl text-center">
                <div className="flex items-start justify-center gap-2">
                  <h1 className="min-w-0 break-words text-2xl font-semibold leading-snug sm:text-3xl">{displayName}</h1>
                  {page.design_config?.show_verified_badge !== false && (
                    <BadgeCheck className="mt-1 h-5 w-5 shrink-0" style={{ color: accent }} aria-label="Verified" />
                  )}
                </div>
                {headline && (
                  <p className="mt-2 max-w-full break-words text-sm leading-6 sm:text-base" style={{ color: theme.textSecondary }}>
                    {headline}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs" style={{ color: theme.textSecondary }}>
                  {location && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {location}
                    </span>
                  )}
                  {availability && (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium"
                      style={{ background: theme.chipBg, color: theme.chipText }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                      {availability}
                    </span>
                  )}
                </div>
                {bio && (
                  <p className={`mx-auto mt-4 max-w-2xl break-words text-sm leading-6 sm:leading-7 ${view === 'bio' ? 'lg:hidden' : ''}`} style={{ color: theme.textSecondary }}>
                    {bio}
                  </p>
                )}
                {page.languages.length > 0 && (
                  <div className="mt-3 flex flex-wrap justify-center gap-2" aria-label={isAr ? 'اللغات' : 'Languages'}>
                    {page.languages.map((language) => (
                      <span key={language.id} className="rounded-full px-2.5 py-1 text-xs" style={{ background: theme.chipBg, color: theme.chipText }}>
                        {language.name}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mx-auto mt-4 flex w-fit flex-wrap items-center justify-center gap-5 border-y py-2.5 text-xs" style={{ borderColor: theme.cardBorder, color: theme.textSecondary }}>
                  <span><strong className="me-1 text-sm tabular-nums" style={{ color: theme.textPrimary }}>{page.views_count.toLocaleString(isAr ? 'ar-EG' : 'en-EG')}</strong>{isAr ? 'زيارة' : 'views'}</span>
                  <span><strong className="me-1 text-sm tabular-nums" style={{ color: theme.textPrimary }}>{page.clicks_count.toLocaleString(isAr ? 'ar-EG' : 'en-EG')}</strong>{isAr ? 'نقرة رابط' : 'link clicks'}</span>
                </div>
              </div>

              <div className="mx-auto mt-5 flex w-full max-w-2xl min-w-0 flex-wrap justify-center gap-2 no-print">
                {whatsappHref && (
                  <a
                    href={safeHref(whatsappHref) || undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onWhatsApp}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition-colors hover:opacity-90"
                    style={{ background: '#12805c' }}
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    {whatsappCta}
                  </a>
                )}
                {(page.mode === 'cv' || page.mode === 'both') && (
                  <button
                    type="button"
                    onClick={onPrint}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors hover:opacity-80"
                    style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    {isAr ? 'حفظ PDF' : 'Save PDF'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSaveContact}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors hover:opacity-80"
                  style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  {isAr ? 'حفظ جهة الاتصال' : 'Save contact'}
                </button>
                {page.phone && (
                  <a
                    href={safeHref(`tel:${page.phone.replace(/[^\d+]/g, '')}`) || undefined}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors hover:opacity-80"
                    style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    {isAr ? 'اتصال' : 'Call'}
                  </a>
                )}
                {page.email && (
                  <a
                    href={safeHref(`mailto:${page.email.trim()}`) || undefined}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors hover:opacity-80"
                    style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    {isAr ? 'بريد إلكتروني' : 'Email'}
                  </a>
                )}
              </div>

              {enabledLinks.length > 0 && (
                <nav className={`mt-4 flex flex-wrap justify-center gap-2 border-t pt-4 ${view === 'bio' ? 'lg:hidden' : ''}`} style={{ borderColor: theme.cardBorder }} aria-label={isAr ? 'روابط التواصل' : 'Social links'}>
                  {enabledLinks.slice(0, 8).map((link) => (
                    <a
                      key={link.id}
                      href={safeHref(link.url) || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onLinkClick(link.id, link.platform)}
                      title={localized(currentTranslations?.links?.[link.id]?.label, alternativeTranslations?.links?.[link.id]?.label, link.label)}
                      aria-label={localized(currentTranslations?.links?.[link.id]?.label, alternativeTranslations?.links?.[link.id]?.label, link.label)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border transition-colors hover:opacity-75"
                      style={{ borderColor: theme.cardBorder, color: PLATFORM_META[link.platform]?.color || accent }}
                    >
                      <PlatformIcon platform={link.platform} className="h-4 w-4" />
                    </a>
                  ))}
                </nav>
              )}

              {(page.instapay || page.vodafone_cash) && (
                <div className={`mt-4 grid gap-2 ${view === 'bio' ? 'lg:hidden' : ''}`}>
                  {page.instapay && (
                    <button
                      type="button"
                      onClick={() => copyPayment(page.instapay)}
                      className="flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 text-start text-xs"
                      style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Wallet className="h-4 w-4" aria-hidden="true" />
                        InstaPay
                      </span>
                      <span dir="ltr" className="truncate font-mono">{page.instapay}</span>
                    </button>
                  )}
                  {page.vodafone_cash && (
                    <button
                      type="button"
                      onClick={() => copyPayment(page.vodafone_cash)}
                      className="flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 text-start text-xs"
                      style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Phone className="h-4 w-4" aria-hidden="true" />
                        Vodafone Cash
                      </span>
                      <span dir="ltr" className="truncate font-mono">{page.vodafone_cash}</span>
                    </button>
                  )}
                </div>
              )}
              <span className="sr-only" aria-live="polite">
                {copied
                  ? (isAr ? 'تم نسخ الرابط' : 'Link copied')
                  : copiedPayment
                    ? (isAr ? 'تم النسخ' : 'Copied')
                    : ''}
              </span>
            </div>
          </section>
        </aside>

        <section className="min-w-0 w-full space-y-4 lg:pt-1">
          {profileTabs.length > 1 && (
            <nav
              className="flex w-fit max-w-full rounded-2xl border p-1"
              style={{ background: theme.cardBg, borderColor: theme.cardBorder }}
              aria-label={isAr ? 'أقسام الصفحة' : 'Profile sections'}
              role="tablist"
            >
              {profileTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={view === tab.id}
                  onClick={() => setView(tab.id)}
                  className="min-h-10 min-w-24 flex-1 rounded-xl px-4 text-xs font-semibold transition-colors sm:min-w-28 sm:text-sm"
                  style={view === tab.id ? { background: accent, color: theme.accentText } : { color: theme.textSecondary }}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          )}

          <article className="min-w-0 w-full overflow-hidden rounded-3xl border p-4 shadow-sm sm:p-6 lg:p-7" style={cardStyle}>
            {view === 'bio' ? (
              <section aria-label={isAr ? 'الروابط' : 'Links'}>
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">{isAr ? 'روابطي' : 'My links'}</h2>
                    <p className="mt-1 text-sm" style={{ color: theme.textSecondary }}>
                      {isAr ? 'طرق التواصل ومتابعة أعمالي' : 'Ways to connect and explore my work'}
                    </p>
                    {bio && (
                      <p className="mt-3 hidden max-w-3xl text-sm leading-7 lg:block" style={{ color: theme.textSecondary }}>
                        {bio}
                      </p>
                    )}
                  </div>
                  {page.website && safeHref(page.website) && (
                    <a
                      href={safeHref(page.website) || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold"
                      style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                    >
                      <Globe className="h-4 w-4" aria-hidden="true" />
                      {isAr ? 'الموقع' : 'Website'}
                    </a>
                  )}
                </div>

                {enabledLinks.length > 0 ? (
                  <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {enabledLinks.map((link) => {
                      const meta = PLATFORM_META[link.platform];
                      const highlighted = Boolean(link.highlight);
                      return (
                        <a
                          key={link.id}
                          href={safeHref(link.url) || undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onLinkClick(link.id, link.platform)}
                          className={`group flex min-h-24 min-w-0 items-center gap-3 rounded-2xl border p-4 transition-colors hover:opacity-85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                            highlighted ? 'sm:col-span-2 xl:col-span-2' : ''
                          }`}
                          style={{
                            background: highlighted ? theme.chipBg : theme.isDark ? 'rgba(255,255,255,0.03)' : '#fff',
                            color: theme.textPrimary,
                            borderColor: highlighted ? accent : theme.cardBorder,
                          }}
                        >
                          <span
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                            style={{
                              background: `${meta?.color || accent}1A`,
                              color: meta?.color || accent,
                            }}
                          >
                            <PlatformIcon platform={link.platform} className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{localized(currentTranslations?.links?.[link.id]?.label, alternativeTranslations?.links?.[link.id]?.label, link.label)}</span>
                            <span dir="ltr" className="mt-1 block truncate text-start text-xs" style={{ color: theme.textSecondary }} title={linkDestination(link.url)}>
                              {linkDestination(link.url)}
                            </span>
                            {localized(currentTranslations?.links?.[link.id]?.subtitle, alternativeTranslations?.links?.[link.id]?.subtitle, link.subtitle || '') && (
                              <span className="mt-1 block truncate text-xs" style={{ color: theme.textSecondary }}>{localized(currentTranslations?.links?.[link.id]?.subtitle, alternativeTranslations?.links?.[link.id]?.subtitle, link.subtitle || '')}</span>
                            )}
                          </span>
                          <ArrowUpRight className="h-4 w-4 shrink-0" style={{ color: theme.textSecondary }} aria-hidden="true" />
                        </a>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-2xl border border-dashed p-8 text-center text-sm" style={{ borderColor: theme.cardBorder, color: theme.textSecondary }}>
                    {isAr ? 'لا توجد روابط مضافة بعد' : 'No links have been added yet'}
                  </p>
                )}

                {(page.instapay || page.vodafone_cash) && (
                  <section className="mt-7 hidden border-t pt-6 lg:block" style={{ borderColor: theme.cardBorder }} aria-label={isAr ? 'طرق الدفع' : 'Payment details'}>
                    <h3 className="text-sm font-semibold">{isAr ? 'طرق الدفع' : 'Payment details'}</h3>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {page.instapay && (
                        <button
                          type="button"
                          onClick={() => copyPayment(page.instapay)}
                          className="flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 text-start text-xs"
                          style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                        >
                          <span className="inline-flex items-center gap-2"><Wallet className="h-4 w-4" aria-hidden="true" />InstaPay</span>
                          <span dir="ltr" className="truncate font-mono">{page.instapay}</span>
                        </button>
                      )}
                      {page.vodafone_cash && (
                        <button
                          type="button"
                          onClick={() => copyPayment(page.vodafone_cash)}
                          className="flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 text-start text-xs"
                          style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
                        >
                          <span className="inline-flex items-center gap-2"><Phone className="h-4 w-4" aria-hidden="true" />Vodafone Cash</span>
                          <span dir="ltr" className="truncate font-mono">{page.vodafone_cash}</span>
                        </button>
                      )}
                    </div>
                  </section>
                )}
              </section>
            ) : view === 'cv' ? (
              <div className="space-y-5">
                {visibleCvSections.length > 1 && sectionTabs}
                {visibleCvSections.length === 0 ? (
                  <div className="rounded-2xl border border-dashed p-8 text-center" style={{ borderColor: theme.cardBorder }}>
                    <FileText className="mx-auto h-8 w-8 opacity-60" aria-hidden="true" />
                    <p className="mt-3 text-sm" style={{ color: theme.textSecondary }}>
                      {isAr ? 'لم تتم إضافة تفاصيل للسيرة الذاتية بعد' : 'CV details have not been added yet'}
                    </p>
                  </div>
                ) : (
                  <div role="tabpanel">
                    {cvSection === 'experience' && page.experiences.length > 0 && (
                      <section>
                        <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
                          <Briefcase className="h-4 w-4" style={{ color: accent }} aria-hidden="true" />
                          {isAr ? 'الخبرات العملية' : 'Experience'}
                        </h2>
                        <div className="space-y-4 border-s-2 ps-4" style={{ borderColor: theme.cardBorder }}>
                          {page.experiences.map((experience) => (
                            <article key={experience.id} className="relative rounded-2xl border p-4" style={{ borderColor: theme.cardBorder }}>
                              <span className="absolute -start-[1.4rem] top-5 h-2.5 w-2.5 rounded-full" style={{ background: accent }} aria-hidden="true" />
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <h3 className="text-sm font-semibold">{localized(currentTranslations?.experiences?.[experience.id]?.role, alternativeTranslations?.experiences?.[experience.id]?.role, experience.role)}</h3>
                                  <p className="mt-1 text-sm" style={{ color: accent }}>{localized(currentTranslations?.experiences?.[experience.id]?.company, alternativeTranslations?.experiences?.[experience.id]?.company, experience.company)}</p>
                                </div>
                                <span className="text-xs tabular-nums" style={{ color: theme.textSecondary }}>{localized(currentTranslations?.experiences?.[experience.id]?.period, alternativeTranslations?.experiences?.[experience.id]?.period, experience.period)}</span>
                              </div>
                              {localized(currentTranslations?.experiences?.[experience.id]?.description, alternativeTranslations?.experiences?.[experience.id]?.description, experience.description) && (
                                <p className="mt-3 text-sm leading-7" style={{ color: theme.textSecondary }}>
                                  {localized(currentTranslations?.experiences?.[experience.id]?.description, alternativeTranslations?.experiences?.[experience.id]?.description, experience.description)}
                                </p>
                              )}
                            </article>
                          ))}
                        </div>
                      </section>
                    )}

                    {cvSection === 'projects' && page.projects.length > 0 && (
                      <section>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                          <h2 className="flex items-center gap-2 text-base font-semibold">
                            <Globe className="h-4 w-4" style={{ color: accent }} aria-hidden="true" />
                            {isAr ? 'المشاريع والأعمال' : 'Projects & portfolio'}
                          </h2>
                          {projectTags.length > 0 && (
                            <div className="flex max-w-full gap-2 overflow-x-auto pb-1" aria-label={isAr ? 'تصفية المشاريع' : 'Filter projects'}>
                              {[
                                ['all', isAr ? 'الكل' : 'All'],
                                ...projectTags.map((tag) => [tag, tag] as [string, string]),
                              ].map(([value, label]) => (
                                <button
                                  key={value}
                                  type="button"
                                  onClick={() => setProjectFilter(value)}
                                  aria-pressed={projectFilter === value}
                                  className="min-h-9 shrink-0 rounded-full border px-3 text-xs font-medium"
                                  style={
                                    projectFilter === value
                                      ? { background: accent, borderColor: accent, color: theme.accentText }
                                      : { borderColor: theme.cardBorder, color: theme.textSecondary }
                                  }
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-2 md:overflow-visible xl:grid-cols-3">
                          {visibleProjects.map((project) => (
                            <article
                              key={project.id}
                              className="flex min-w-[82%] snap-start flex-col overflow-hidden rounded-2xl border sm:min-w-[60%] md:min-w-0"
                              style={{ borderColor: theme.cardBorder, background: theme.isDark ? 'rgba(255,255,255,0.04)' : '#fff' }}
                            >
                              {imageUrl(project.image_url) && (
                                <button
                                  type="button"
                                  onClick={() => setLightboxProject(project)}
                                  className="block aspect-[16/9] w-full overflow-hidden"
                                  aria-label={isAr ? `عرض صورة ${localized(currentTranslations?.projects?.[project.id]?.title, alternativeTranslations?.projects?.[project.id]?.title, project.title)}` : `View ${localized(currentTranslations?.projects?.[project.id]?.title, alternativeTranslations?.projects?.[project.id]?.title, project.title)} image`}
                                >
                                  <img
                                    src={imageUrl(project.image_url) || undefined}
                                    alt={localized(currentTranslations?.projects?.[project.id]?.title, alternativeTranslations?.projects?.[project.id]?.title, project.title)}
                                    className="h-full w-full object-cover transition-transform duration-200 hover:scale-[1.02]"
                                    loading="lazy"
                                  />
                                </button>
                              )}
                              <div className="flex flex-1 flex-col p-4">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="text-sm font-semibold">{localized(currentTranslations?.projects?.[project.id]?.title, alternativeTranslations?.projects?.[project.id]?.title, project.title)}</h3>
                                  {safeHref(project.url) && (
                                    <a
                                      href={safeHref(project.url) || undefined}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      aria-label={isAr ? `فتح ${localized(currentTranslations?.projects?.[project.id]?.title, alternativeTranslations?.projects?.[project.id]?.title, project.title)}` : `Open ${localized(currentTranslations?.projects?.[project.id]?.title, alternativeTranslations?.projects?.[project.id]?.title, project.title)}`}
                                      className="shrink-0"
                                      style={{ color: accent }}
                                    >
                                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                                    </a>
                                  )}
                                </div>
                                {localized(currentTranslations?.projects?.[project.id]?.description, alternativeTranslations?.projects?.[project.id]?.description, project.description) && (
                                  <p className="mt-2 flex-1 text-sm leading-6" style={{ color: theme.textSecondary }}>
                                    {localized(currentTranslations?.projects?.[project.id]?.description, alternativeTranslations?.projects?.[project.id]?.description, project.description)}
                                  </p>
                                )}
                                {project.tags.length > 0 && (
                                  <div className="mt-3 flex flex-wrap gap-1.5">
                                    {project.tags.map((tag) => (
                                      <span key={tag} className="rounded-full px-2.5 py-1 text-[11px]" style={{ background: theme.chipBg, color: theme.chipText }}>
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                      </section>
                    )}

                    {cvSection === 'education' && page.education.length > 0 && (
                      <section>
                        <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
                          <GraduationCap className="h-4 w-4" style={{ color: accent }} aria-hidden="true" />
                          {isAr ? 'التعليم' : 'Education'}
                        </h2>
                        <div className="space-y-3">
                          {page.education.map((item) => (
                            <article key={item.id} className="rounded-2xl border p-4" style={{ borderColor: theme.cardBorder }}>
                              <div className="flex flex-wrap justify-between gap-2">
                                <div>
                                  <h3 className="text-sm font-semibold">{localized(currentTranslations?.education?.[item.id]?.degree, alternativeTranslations?.education?.[item.id]?.degree, item.degree)}</h3>
                                  <p className="mt-1 text-sm" style={{ color: theme.textSecondary }}>{localized(currentTranslations?.education?.[item.id]?.school, alternativeTranslations?.education?.[item.id]?.school, item.school)}</p>
                                </div>
                                <span className="text-xs tabular-nums" style={{ color: theme.textSecondary }}>{item.period}</span>
                              </div>
                            </article>
                          ))}
                        </div>
                      </section>
                    )}

                    {cvSection === 'certifications' && page.certifications.length > 0 && (
                      <section>
                        <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
                          <BadgeCheck className="h-4 w-4" style={{ color: accent }} aria-hidden="true" />
                          {isAr ? 'الشهادات' : 'Certificates'}
                        </h2>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {page.certifications.map((certificate) => (
                            <article key={certificate.id} className="rounded-2xl border p-4" style={{ borderColor: theme.cardBorder }}>
                              <h3 className="text-sm font-semibold">{certificate.title}</h3>
                              <p className="mt-2 text-sm" style={{ color: theme.textSecondary }}>
                                {[certificate.issuer, certificate.year].filter(Boolean).join(' · ')}
                              </p>
                            </article>
                          ))}
                        </div>
                      </section>
                    )}

                    {cvSection === 'skills' && page.skills.length > 0 && (
                      <section>
                        <h2 className="mb-4 text-base font-semibold">{isAr ? 'المهارات' : 'Skills'}</h2>
                        <div className="flex flex-wrap gap-2">
                          {page.skills.map((skill) => (
                            <span key={skill} className="rounded-xl px-3 py-2 text-sm" style={{ background: theme.chipBg, color: theme.chipText }}>
                              {skill}
                            </span>
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <section className="mx-auto max-w-2xl space-y-5" aria-label={isAr ? 'بطاقة التواصل' : 'Contact card'}>
                <header className="text-center">
                  <h2 className="text-xl font-semibold">{isAr ? 'بطاقة التواصل' : 'Contact card'}</h2>
                  <p className="mt-1 text-sm" style={{ color: theme.textSecondary }}>
                    {isAr ? 'كل بيانات التواصل المهمة في مكان واحد' : 'The easiest ways to reach and remember me'}
                  </p>
                </header>
                <article className="relative overflow-hidden rounded-3xl border p-5 shadow-xl sm:p-8" style={{ borderColor: theme.cardBorder, background: `linear-gradient(145deg, ${theme.canvasBgStart}, ${theme.canvasBgEnd})` }}>
                  <div className="pointer-events-none absolute -end-16 -top-20 h-56 w-56 rounded-full opacity-20 blur-3xl" style={{ background: accent }} aria-hidden="true" />
                  <div className="relative flex min-w-0 items-center gap-4">
                    {imageUrl(page.avatar_url) ? (
                      <img src={imageUrl(page.avatar_url) || undefined} alt="" className="h-16 w-16 shrink-0 rounded-2xl border object-cover" style={{ borderColor: theme.cardBorder }} />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-2xl font-bold" style={{ background: accent, color: theme.accentText }} aria-hidden="true">
                        {initials || displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="break-words text-xl font-bold sm:text-2xl">{displayName}</h3>
                      {headline && (
                        <p className="mt-1 break-words text-sm" style={{ color: theme.textSecondary }}>
                          {headline}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="relative mt-6 grid gap-2 sm:grid-cols-2">
                    {page.phone && (
                      <a href={safeHref(`tel:${page.phone.replace(/[^\d+]/g, '')}`) || undefined} className="flex min-h-12 min-w-0 items-center gap-3 rounded-2xl border px-4 text-sm transition-colors hover:opacity-80" style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}>
                        <Phone className="h-4 w-4 shrink-0" style={{ color: accent }} aria-hidden="true" />
                        <span dir="ltr" className="min-w-0 break-all">{page.phone}</span>
                      </a>
                    )}
                    {page.email && (
                      <a href={safeHref(`mailto:${page.email.trim()}`) || undefined} className="flex min-h-12 min-w-0 items-center gap-3 rounded-2xl border px-4 text-sm transition-colors hover:opacity-80" style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}>
                        <Mail className="h-4 w-4 shrink-0" style={{ color: accent }} aria-hidden="true" />
                        <span className="min-w-0 break-all">{page.email}</span>
                      </a>
                    )}
                    {page.location && (
                      <div className="flex min-h-12 min-w-0 items-center gap-3 rounded-2xl border px-4 text-sm" style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}>
                        <MapPin className="h-4 w-4 shrink-0" style={{ color: accent }} aria-hidden="true" />
                        <span className="min-w-0 break-words">{page.location}</span>
                      </div>
                    )}
                    <a href={profileUrl} className="flex min-h-12 min-w-0 items-center gap-3 rounded-2xl border px-4 text-sm transition-colors hover:opacity-80" style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}>
                      <Globe className="h-4 w-4 shrink-0" style={{ color: accent }} aria-hidden="true" />
                      <span className="min-w-0 break-all">{profileUrl.replace(/^https?:\/\//, '')}</span>
                    </a>
                  </div>
                </article>
                <div className="flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={onSaveContact} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-opacity hover:opacity-85" style={{ background: accent, color: theme.accentText }}>
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    {isAr ? 'حفظ جهة الاتصال' : 'Save contact'}
                  </button>
                  <button type="button" onClick={onOpenShare} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors hover:opacity-80" style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}>
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                    {isAr ? 'مشاركة البطاقة' : 'Share card'}
                  </button>
                </div>
              </section>
            )}
          </article>
        </section>
      </div>

      <article className="public-profile-print mx-auto hidden max-w-[190mm] space-y-6 text-sm text-black" dir={isAr ? 'rtl' : 'ltr'}>
        <header className="border-b border-slate-300 pb-4">
          <div className="flex items-start gap-4">
            {imageUrl(page.avatar_url) && (
              <img src={imageUrl(page.avatar_url) || undefined} alt="" className="h-20 w-20 rounded-xl object-cover" />
            )}
            <div>
              <h1 className="text-2xl font-semibold">{displayName}</h1>
              {headline && <p className="mt-1 text-base">{headline}</p>}
              <p className="mt-2 text-xs">
                {[location, page.email, page.phone, page.website].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          {bio && <p className="mt-3 leading-6">{bio}</p>}
        </header>

        {page.experiences.length > 0 && (
          <section>
            <h2 className="mb-2 border-b border-slate-300 pb-1 text-base font-semibold">{isAr ? 'الخبرات العملية' : 'Experience'}</h2>
            {page.experiences.map((item) => (
              <article key={item.id} className="mb-3 break-inside-avoid">
                <h3 className="font-semibold">{item.role}{item.company ? ` · ${item.company}` : ''}</h3>
                <p className="text-xs">{item.period}</p>
                {item.description && <p className="mt-1 leading-6">{item.description}</p>}
              </article>
            ))}
          </section>
        )}

        {page.projects.length > 0 && (
          <section>
            <h2 className="mb-2 border-b border-slate-300 pb-1 text-base font-semibold">{isAr ? 'المشاريع' : 'Projects'}</h2>
            {page.projects.map((item) => (
              <article key={item.id} className="mb-3 break-inside-avoid">
                <h3 className="font-semibold">{item.title}</h3>
                {item.description && <p className="mt-1 leading-6">{item.description}</p>}
                {item.url && <p className="mt-1 break-all text-xs">{item.url}</p>}
              </article>
            ))}
          </section>
        )}

        {page.education.length > 0 && (
          <section>
            <h2 className="mb-2 border-b border-slate-300 pb-1 text-base font-semibold">{isAr ? 'التعليم' : 'Education'}</h2>
            {page.education.map((item) => (
              <article key={item.id} className="mb-2 break-inside-avoid">
                <p className="font-semibold">{localized(currentTranslations?.education?.[item.id]?.degree, alternativeTranslations?.education?.[item.id]?.degree, item.degree)}</p>
                <p>{[localized(currentTranslations?.education?.[item.id]?.school, alternativeTranslations?.education?.[item.id]?.school, item.school), item.period].filter(Boolean).join(' · ')}</p>
              </article>
            ))}
          </section>
        )}

        {page.certifications.length > 0 && (
          <section>
            <h2 className="mb-2 border-b border-slate-300 pb-1 text-base font-semibold">{isAr ? 'الشهادات' : 'Certificates'}</h2>
            <ul className="list-inside list-disc">
              {page.certifications.map((item) => (
                <li key={item.id}>{[item.title, item.issuer, item.year].filter(Boolean).join(' · ')}</li>
              ))}
            </ul>
          </section>
        )}

        {page.skills.length > 0 && (
          <section>
            <h2 className="mb-2 border-b border-slate-300 pb-1 text-base font-semibold">{isAr ? 'المهارات' : 'Skills'}</h2>
            <p>{page.skills.join(' · ')}</p>
          </section>
        )}
      </article>

      {dockVisible && (
        <nav
          className="glass-flyout mobile-safe-dock fixed z-40 flex items-center gap-2 rounded-2xl p-2 shadow-2xl md:hidden no-print"
          aria-label={isAr ? 'إجراءات سريعة' : 'Quick actions'}
        >
          {whatsappHref ? (
            <a
              href={safeHref(whatsappHref) || undefined}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onWhatsApp}
              className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold text-white"
              style={{ background: '#12805c' }}
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{isAr ? 'واتساب' : 'WhatsApp'}</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold text-white"
              style={{ background: accent }}
            >
              <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'حفظ PDF' : 'Save PDF'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={copyProfileUrl}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
            style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
            aria-label={copied ? (isAr ? 'تم نسخ الرابط' : 'Link copied') : (isAr ? 'نسخ الرابط' : 'Copy link')}
          >
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
            style={{ borderColor: theme.cardBorder, color: theme.textPrimary }}
            aria-label={isAr ? 'فتح رمز QR والمشاركة' : 'Open QR and sharing'}
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      )}

      <dialog
        ref={projectDialogRef}
        className="project-lightbox-dialog m-auto overflow-visible rounded-2xl bg-transparent p-0 backdrop:bg-slate-950/80"
        onClose={() => setLightboxProject(null)}
        onClick={(event) => {
          if (event.target === projectDialogRef.current) setLightboxProject(null);
        }}
        aria-label={isAr ? 'معاينة المشروع' : 'Project image preview'}
      >
        {lightboxProject && (
          <div className="relative rounded-2xl bg-white p-2 shadow-2xl">
            <button
              type="button"
              onClick={() => setLightboxProject(null)}
              className="absolute -end-3 -top-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-white"
              aria-label={isAr ? 'إغلاق المعاينة' : 'Close preview'}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <img
              src={imageUrl(lightboxProject.image_url) || undefined}
              alt={lightboxProject.title}
              className="project-lightbox-image max-w-full rounded-xl object-contain"
            />
            <p className="px-2 py-2 text-sm font-semibold text-slate-900">{lightboxProject.title}</p>
          </div>
        )}
      </dialog>

      {!page.hide_watermark && (
        <footer className="no-print relative mx-auto mt-8 max-w-[1200px] text-center text-xs" style={{ color: theme.textSecondary }}>
          <a href="/" className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-2 hover:opacity-80">
            {isAr ? 'صُنع بـ سيرتي' : 'Made with Siraty'}
          </a>
        </footer>
      )}
      <p className="no-print mx-auto mt-2 max-w-[1200px] text-center text-[10px] opacity-70" dir="ltr" style={{ color: theme.textSecondary }}>
        Updated: {page.updated_at || '—'}
      </p>

      {fallbackAction && (
        <div className="modal-viewport-overlay no-print fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-fallback-title"
            className="modal-viewport-panel w-full max-w-md rounded-3xl border border-white/60 bg-white p-5 text-slate-900 shadow-2xl"
            dir={isAr ? 'rtl' : 'ltr'}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="profile-fallback-title" className="text-lg font-bold">
                  {fallbackAction === 'contact'
                    ? (isAr ? 'احفظ بيانات التواصل' : 'Save contact details')
                    : (isAr ? 'افتح الصفحة في المتصفح' : 'Open this page in your browser')}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {fallbackAction === 'contact'
                    ? (isAr
                      ? 'متصفح التطبيق قد يمنع تنزيل جهة الاتصال. انسخ الملخص أو افتح الرابط في Safari أو Chrome لإكمال التنزيل.'
                      : 'This in-app browser may block contact downloads. Copy the summary or open this link in Safari or Chrome to download the contact.')
                    : (isAr
                      ? 'قد لا يدعم متصفح التطبيق الطباعة أو حفظ PDF. افتح الرابط في Safari أو Chrome ثم استخدم الطباعة أو حفظ PDF.'
                      : 'This in-app browser may block printing or PDF export. Open the link in Safari or Chrome, then choose Print or Save as PDF.')}
                </p>
              </div>
              <button type="button" onClick={() => setFallbackAction(null)} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100" aria-label={isAr ? 'إغلاق' : 'Close'}>
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {fallbackAction === 'contact' && (
              <>
                <textarea
                  id="contact-summary-fallback"
                  readOnly
                  value={contactSummary}
                  rows={5}
                  className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6"
                  aria-label={isAr ? 'ملخص بيانات التواصل' : 'Contact summary'}
                />
                <button type="button" onClick={() => void copyContactSummary()} className="mt-3 min-h-11 w-full rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white">
                  {fallbackCopied ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ ملخص التواصل' : 'Copy contact summary')}
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
};
