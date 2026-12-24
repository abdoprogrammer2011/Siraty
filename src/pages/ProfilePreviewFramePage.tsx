import React, { useEffect, useState } from 'react';
import { CertificationItem, EducationItem, ExperienceItem, LanguageItem, Locale, ProfileLink, ProjectItem, SiratyPage, StoreProduct } from '../types/siraty';
import { PublicProfileView } from '../components/PublicProfileView';
import { ShareCardModal } from '../components/ShareCardModal';
import { Storefront } from '../components/Storefront';

interface PreviewUpdate {
  type: 'siraty:preview-update';
  page: SiratyPage;
  products: StoreProduct[];
  productsLoading: boolean;
  displayLocale: Locale;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasStringFields = (value: Record<string, unknown>, fields: string[]) =>
  fields.every((field) => typeof value[field] === 'string');

const isProfileLink = (value: unknown): value is ProfileLink =>
  isRecord(value) &&
  hasStringFields(value, ['id', 'platform', 'label', 'url']) &&
  typeof value.enabled === 'boolean' &&
  (value.subtitle === undefined || typeof value.subtitle === 'string') &&
  (value.highlight === undefined || typeof value.highlight === 'boolean') &&
  (value.clicks === undefined || typeof value.clicks === 'number');

const isExperience = (value: unknown): value is ExperienceItem =>
  isRecord(value) && hasStringFields(value, ['id', 'role', 'company', 'period', 'description']);

const isEducation = (value: unknown): value is EducationItem =>
  isRecord(value) && hasStringFields(value, ['id', 'degree', 'school', 'period']);

const isLanguage = (value: unknown): value is LanguageItem =>
  isRecord(value) && hasStringFields(value, ['id', 'name', 'level']);

const isProject = (value: unknown): value is ProjectItem =>
  isRecord(value) &&
  hasStringFields(value, ['id', 'title', 'description', 'url']) &&
  Array.isArray(value.tags) &&
  value.tags.every((tag) => typeof tag === 'string') &&
  (value.image_url === undefined || typeof value.image_url === 'string');

const isCertification = (value: unknown): value is CertificationItem =>
  isRecord(value) && hasStringFields(value, ['id', 'title', 'issuer', 'year']);

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const isSiratyPage = (value: unknown): value is SiratyPage => {
  if (!isRecord(value)) return false;
  return (
    hasStringFields(value, [
      'id', 'user_id', 'username', 'locale', 'display_name', 'headline', 'bio',
      'location', 'avatar_url', 'availability', 'email', 'phone', 'whatsapp',
      'website', 'instapay', 'vodafone_cash', 'theme_id', 'font_family',
      'button_style', 'card_style', 'created_at', 'updated_at',
    ]) &&
    (value.page_type === undefined || value.page_type === 'personal' || value.page_type === 'store') &&
    (value.mode === 'bio' || value.mode === 'cv' || value.mode === 'both') &&
    (value.locale === 'ar' || value.locale === 'en') &&
    typeof value.is_published === 'boolean' &&
    typeof value.hide_watermark === 'boolean' &&
    typeof value.views_count === 'number' &&
    typeof value.clicks_count === 'number' &&
    isStringArray(value.skills) &&
    Array.isArray(value.links) && value.links.every(isProfileLink) &&
    Array.isArray(value.experiences) && value.experiences.every(isExperience) &&
    Array.isArray(value.education) && value.education.every(isEducation) &&
    Array.isArray(value.languages) && value.languages.every(isLanguage) &&
    Array.isArray(value.projects) && value.projects.every(isProject) &&
    Array.isArray(value.certifications) && value.certifications.every(isCertification) &&
    (value.design_config === undefined || isRecord(value.design_config))
  );
};

const isStoreProduct = (value: unknown): value is StoreProduct =>
  isRecord(value) &&
  hasStringFields(value, [
    'id', 'page_id', 'name', 'section_name', 'description', 'product_type',
    'image_url', 'created_at', 'updated_at',
  ]) &&
  (value.product_type === 'physical' || value.product_type === 'digital') &&
  typeof value.price === 'number' &&
  typeof value.is_active === 'boolean' &&
  typeof value.position === 'number';

const isPreviewUpdate = (value: unknown): value is PreviewUpdate =>
  isRecord(value) &&
  value.type === 'siraty:preview-update' &&
  isSiratyPage(value.page) &&
  Array.isArray(value.products) &&
  value.products.every(isStoreProduct) &&
  typeof value.productsLoading === 'boolean' &&
  (value.displayLocale === 'ar' || value.displayLocale === 'en');

export const ProfilePreviewFramePage: React.FC = () => {
  const [preview, setPreview] = useState<PreviewUpdate | null>(null);
  const [displayLocale, setDisplayLocale] = useState<Locale>('ar');
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    const handleMessage = (event: MessageEvent<unknown>) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      if (!isPreviewUpdate(event.data)) return;
      setPreview(event.data);
      setDisplayLocale(event.data.displayLocale);
    };

    window.addEventListener('message', handleMessage);
    window.parent.postMessage({ type: 'siraty:preview-ready' }, window.location.origin);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  if (!preview) {
    return (
      <main className="grid min-h-[100dvh] place-items-center bg-slate-50 p-4 text-sm text-slate-500" role="status">
        Loading preview…
      </main>
    );
  }

  return preview.page.page_type === 'store' ? (
    <Storefront
      page={preview.page}
      products={preview.products}
      productsLoading={preview.productsLoading}
      preview
    />
  ) : (
    <>
      <PublicProfileView
        page={preview.page}
        displayLocale={displayLocale}
        onDisplayLocaleChange={setDisplayLocale}
        onOpenShare={() => setShareOpen(true)}
        onLinkClick={() => undefined}
        onActionEvent={() => undefined}
      />
      {shareOpen && (
        <ShareCardModal
          page={preview.page}
          locale={displayLocale}
          open
          onClose={() => setShareOpen(false)}
        />
      )}
    </>
  );
};
