import React, { useEffect, useState } from 'react';
import { Check, Loader2, Upload, X } from 'lucide-react';
import { Locale, PageMode, SiratyPage } from '../../types/siraty';
import { useI18n } from '../../lib/i18n';
import { uploadAvatarImage } from '../../lib/supabase';
import { checkUsernameAvailable } from '../../lib/dataService';
import { getPublicSiteUrl } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface InfoTabProps {
  page: SiratyPage;
  userId: string;
  onChange: (updates: Partial<SiratyPage>) => void;
}

export const InfoTab: React.FC<InfoTabProps> = ({ page, userId, onChange }) => {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isStore = page.page_type === 'store';
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'ok' | 'taken' | 'error'>('idle');
  const { user } = useAuth();
  const publicHost = (() => {
    try { return new URL(getPublicSiteUrl()).host; } catch { return 'siraty.app'; }
  })();
  const updateTranslation = (language: Locale, field: 'display_name' | 'headline' | 'bio' | 'location' | 'availability' | 'whatsappCta', value: string) => {
    onChange({
      translations: {
        ...page.translations,
        [language]: { ...page.translations?.[language], [field]: value },
      },
    });
  };

  useEffect(() => {
    const clean = page.username.trim().toLowerCase();
    if (!clean) return;
    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      try {
        const ok = await checkUsernameAvailable(clean, page.id);
        setUsernameStatus(ok ? 'ok' : 'taken');
      } catch {
        setUsernameStatus('error');
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [page.username, page.id]);

  const handleAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const url = await uploadAvatarImage(file, userId);
      onChange({ avatar_url: url });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : isAr ? 'تعذر رفع الصورة' : 'Could not upload image');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5 text-sm">
      {!isStore && <fieldset>
        <legend className="mb-2 text-xs font-bold text-slate-700">
          {isAr ? 'نوع الصفحة' : 'Page Mode'}
        </legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          {(
            [
              ['bio', isAr ? 'نبذة وروابط' : 'Bio and links'],
              ['cv', isAr ? 'سيرة وبورتفوليو' : 'CV / Portfolio'],
              ['both', isAr ? 'الاثنان' : 'Both'],
            ] as Array<[PageMode, string]>
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => onChange({ mode: m })}
              className={`h-9 rounded-lg text-xs font-bold transition-colors ${
                page.mode === m
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>}

      {isStore ? (
        <fieldset>
          <label htmlFor="store-locale" className="mb-2 block text-xs font-bold text-slate-700">
            {isAr ? 'لغة المتجر' : 'Store language'}
          </label>
          <select
            id="store-locale"
            value={page.default_locale || page.locale}
            onChange={(event) => {
              const nextLocale = event.target.value as Locale;
              onChange({ locale: nextLocale, default_locale: nextLocale, language_mode: nextLocale });
            }}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
        </fieldset>
      ) : (
        <>
      <fieldset>
        <legend className="mb-2 text-xs font-bold text-slate-700">
          {isAr ? 'لغات الصفحة' : 'Page languages'}
        </legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          {([
            ['ar', isAr ? 'العربية فقط' : 'Arabic only'],
            ['en', isAr ? 'إنجليزية فقط' : 'English only'],
            ['bilingual', isAr ? 'عربي + إنجليزي' : 'Bilingual'],
          ] as const).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChange({
                language_mode: mode,
                default_locale: mode === 'en' ? 'en' : 'ar',
                locale: mode === 'en' ? 'en' : 'ar',
              })}
              className={`min-h-10 rounded-lg px-2 text-[11px] font-bold ${
                (page.language_mode ?? 'ar') === mode
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {(page.language_mode ?? 'ar') === 'bilingual' && (
          <label className="mt-3 block text-xs font-bold text-slate-700">
            {isAr ? 'اللغة الافتراضية' : 'Default locale'}
            <select
              value={page.default_locale || 'ar'}
              onChange={(e) => onChange({ default_locale: e.target.value as 'ar' | 'en', locale: e.target.value as 'ar' | 'en' })}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3"
            >
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </label>
        )}
      </fieldset>

      {/* Page Language */}
      <fieldset>
        <legend className="mb-2 text-xs font-bold text-slate-700">
          {isAr ? 'لغة عرض الصفحة العامة' : 'Public Page Language'}
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['ar', 'العربية (RTL)'],
              ['en', 'English (LTR)'],
            ] as Array<[Locale, string]>
          ).map(([loc, label]) => (
            <button
              key={loc}
              type="button"
              onClick={() => onChange({ locale: loc })}
              className={`h-10 rounded-xl border text-xs font-bold transition-colors ${
                page.locale === loc
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
        </>
      )}

      {/* Username Handle */}
      <div>
        <label htmlFor="page-username" className="mb-1.5 block text-xs font-bold text-slate-700">
          {isStore
            ? isAr ? 'رابط متجرك المميز' : 'Custom store URL'
            : isAr ? 'رابط صفحتك المميز (حروف إنجليزية وأرقام)' : 'Custom URL Handle'}
        </label>
        <div dir="ltr" className="flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-200">
          <span className="bg-slate-50 px-3 py-2.5 text-xs font-mono text-slate-500 border-r border-slate-200">
            {publicHost}/
          </span>
          <input
            id="page-username"
            type="text"
            value={page.username}
            onChange={(e) => onChange({ username: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') })}
            className="min-w-0 flex-1 px-3 py-2.5 text-sm font-mono text-slate-900 focus:outline-none"
          />
          <span className="px-2.5">
            {usernameStatus === 'checking' && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
            {usernameStatus === 'ok' && <Check className="h-4 w-4 text-emerald-600" />}
            {usernameStatus === 'taken' && <X className="h-4 w-4 text-red-600" />}
          </span>
        </div>
        {usernameStatus === 'taken' && (
          <p className="mt-1 text-xs font-semibold text-red-600">
            {isAr ? 'الاسم ده مستخدم أو غير صالح (3 أحرف إنجليزية على الأقل)' : 'Taken or invalid (min 3 lowercase chars)'}
          </p>
        )}
        {usernameStatus === 'error' && (
          <p className="mt-1 text-xs font-semibold text-red-600" role="status">
            {isAr ? 'تعذر التحقق من الاسم. تحقق من الاتصال وحاول مجددًا.' : 'Could not check this name. Check your connection and try again.'}
          </p>
        )}
      </div>

      {/* Avatar */}
      <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
        {page.avatar_url ? (
          <img
            src={page.avatar_url}
            alt={page.display_name}
            className="h-16 w-16 rounded-full object-cover border border-slate-200"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-xl font-extrabold text-emerald-700">
            {page.display_name.slice(0, 1) || 'S'}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800">
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            <span>{isStore ? isAr ? 'رفع شعار المتجر' : 'Upload store logo' : isAr ? 'رفع صورة' : 'Upload Photo'}</span>
            <input type="file" accept="image/*" onChange={handleAvatar} className="sr-only" />
          </label>
          {page.avatar_url && (
            <button
              type="button"
              onClick={() => onChange({ avatar_url: '' })}
              className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              {isStore ? isAr ? 'إزالة الشعار' : 'Remove logo' : isAr ? 'إزالة' : 'Remove'}
            </button>
          )}
        </div>
        {uploadError && (
          <p className="text-xs font-semibold text-red-600" role="alert">
            {uploadError}
          </p>
        )}
      </div>

      {/* Identity fields */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="display-name" className="mb-1 block text-xs font-bold text-slate-700">
            {isStore ? isAr ? 'اسم المتجر' : 'Store name' : isAr ? 'الاسم المعروض' : 'Display Name'}
          </label>
          <input
            id="display-name"
            type="text"
            value={page.display_name}
            onChange={(e) => onChange({ display_name: e.target.value })}
            placeholder={isStore ? isAr ? 'مثال: متجر لمسة' : 'Example: Lamsa Store' : undefined}
            className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="location" className="mb-1 block text-xs font-bold text-slate-700">
            {isStore ? isAr ? 'المدينة / منطقة التوصيل' : 'City / delivery area' : isAr ? 'المدينة / البلد' : 'Location'}
          </label>
          <input
            id="location"
            type="text"
            value={page.location}
            onChange={(e) => onChange({ location: e.target.value })}
            placeholder={isAr ? 'القاهرة، مصر' : 'Cairo, Egypt'}
            className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {isStore && (
        <div>
          <label htmlFor="headline" className="mb-1 block text-xs font-bold text-slate-700">
            {isAr ? 'عبارة قصيرة عن المتجر (اختياري)' : 'Short store tagline (optional)'}
          </label>
          <input
            id="headline"
            type="text"
            value={page.headline}
            onChange={(e) => onChange({ headline: e.target.value })}
            className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
      )}

      {!isStore && <div>
        <label htmlFor="headline" className="mb-1 block text-xs font-bold text-slate-700">
          {isAr ? 'المسمى الوظيفي أو النبذة السريعة' : 'Headline / Role'}
        </label>
        <input
          id="headline"
          type="text"
          value={page.headline}
          onChange={(e) => onChange({ headline: e.target.value })}
          className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-500 focus:outline-none"
        />
      </div>}

      {!isStore && <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{isAr ? 'المحتوى العربي والإنجليزي' : 'Arabic & English content'}</h3>
          <p className="mt-1 text-xs text-slate-500">{isAr ? 'اكتب كل لغة بشكل مستقل؛ عند ترك خانة فارغة ستظهر قيمة اللغة الأخرى.' : 'Write both languages independently. Empty fields fall back to the other language.'}</p>
        </div>
        {([
          ['display_name', isAr ? 'الاسم' : 'Name'],
          ['headline', isAr ? 'المسمى المهني' : 'Headline'],
          ['bio', isAr ? 'النبذة' : 'Bio'],
          ['location', isAr ? 'الموقع' : 'Location'],
          ['availability', isAr ? 'التوفر' : 'Availability'],
          ['whatsappCta', isAr ? 'نص زر واتساب' : 'WhatsApp button label'],
        ] as const).map(([field, label]) => (
          <div key={field} className="grid gap-2 sm:grid-cols-2">
            {(['ar', 'en'] as const).map((language) => (
              <label key={language} className="text-xs font-semibold text-slate-600">
                {label} · {language === 'ar' ? 'العربية' : 'English'}
                <input
                  type="text"
                  dir={language === 'ar' ? 'rtl' : 'ltr'}
                  lang={language}
                  value={page.translations?.[language]?.[field] || ''}
                  onChange={(event) => updateTranslation(language, field, event.target.value)}
                  className={`mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm ${language === 'ar' ? 'font-profile-cairo' : 'font-profile-inter'}`}
                />
              </label>
            ))}
          </div>
        ))}
        <label className="flex items-start gap-2 text-xs font-medium text-slate-700">
          <input type="checkbox" checked={page.noindex ?? false} onChange={(event) => onChange({ noindex: event.target.checked })} className="mt-0.5 accent-emerald-700" />
          <span>{isAr ? 'إخفاء معلومات الصفحة من معاينات محركات البحث والمشاركة' : 'Use neutral metadata in search and link previews'}</span>
        </label>
      </section>}

      <div>
        <label htmlFor="bio" className="mb-1 block text-xs font-bold text-slate-700">
          {isStore ? isAr ? 'وصف المتجر' : 'About the store' : isAr ? 'نبذة عنك' : 'About / Bio'}
        </label>
        <textarea
          id="bio"
          rows={3}
          value={page.bio}
          onChange={(e) => onChange({ bio: e.target.value })}
          placeholder={isStore ? isAr ? 'اكتب وصفًا لمنتجات متجرك وما يميّزه' : 'Describe your products and what makes your store useful' : undefined}
          className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {!isStore && <div>
        <label htmlFor="availability" className="mb-1 block text-xs font-bold text-slate-700">
          {isAr ? 'حالة التفرغ (Badge)' : 'Availability Badge'}
        </label>
        <input
          id="availability"
          type="text"
          value={page.availability}
          onChange={(e) => onChange({ availability: e.target.value })}
          placeholder={isAr ? 'متاح للعمل الحر' : 'Available for freelance'}
          className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-500 focus:outline-none"
        />
      </div>}

      {/* Contact & Egyptian Payment shortcuts */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
        <p className="text-xs font-extrabold text-slate-800">
          {isStore
            ? isAr ? 'تواصل المتجر وطرق الدفع' : 'Store contact and payments'
            : isAr ? 'التواصل السريع وطرق الدفع المصرية' : 'Direct Contact & Egypt Payments'}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {!isStore && <div>
            <label htmlFor="wa-num" className="mb-1 block text-[11px] font-bold text-slate-600">
              {isAr ? 'رقم واتساب (مع كود الدولة)' : 'WhatsApp Number'}
            </label>
            <input
              id="wa-num"
              type="text"
              dir="ltr"
              value={page.whatsapp}
              onChange={(e) => onChange({ whatsapp: e.target.value })}
              placeholder="201001234567"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono"
            />
          </div>}
          <div>
            <label htmlFor="phone-num" className="mb-1 block text-[11px] font-bold text-slate-600">
              {isAr ? 'رقم الهاتف' : 'Phone'}
            </label>
            <input
              id="phone-num"
              type="text"
              dir="ltr"
              value={page.phone}
              onChange={(e) => onChange({ phone: e.target.value })}
              placeholder="+20 100 123 4567"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono"
            />
          </div>
          {!isStore && <div>
            <label htmlFor="contact-email" className="mb-1 block text-[11px] font-bold text-slate-600">
              {isAr ? 'البريد الإلكتروني' : 'Email'}
            </label>
            <input
              id="contact-email"
              type="email"
              dir="ltr"
              value={page.email}
              onChange={(e) => onChange({ email: e.target.value })}
              placeholder="name@email.com"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono"
            />
          </div>}
          <div>
            <label htmlFor="instapay" className="mb-1 block text-[11px] font-bold text-violet-700">
              InstaPay Handle
            </label>
            <input
              id="instapay"
              type="text"
              dir="ltr"
              value={page.instapay}
              onChange={(e) => onChange({ instapay: e.target.value })}
              placeholder="abdelrahman-ellathy@instapay"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono"
            />
          </div>
          <div>
            <label htmlFor="vf-cash" className="mb-1 block text-[11px] font-bold text-red-700">
              Vodafone Cash
            </label>
            <input
              id="vf-cash"
              type="text"
              dir="ltr"
              value={page.vodafone_cash}
              onChange={(e) => onChange({ vodafone_cash: e.target.value })}
              placeholder={isAr ? 'رقم فودافون كاش' : 'Vodafone Cash number'}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono"
            />
          </div>
        </div>
      </div>

      {/* Toggles */}
      <div className="space-y-2.5 pt-1">
        <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 cursor-pointer">
          <span className="text-xs font-bold text-slate-800">
            {isStore ? isAr ? 'نشر المتجر للعامة' : 'Publish store publicly' : isAr ? 'نشر الصفحة للعامة' : 'Publish page publicly'}
          </span>
          <input
            type="checkbox"
            checked={page.is_published}
            onChange={(e) => onChange({ is_published: e.target.checked })}
            className="h-4 w-4 accent-emerald-600"
          />
        </label>
        <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 cursor-pointer">
          <span className="text-xs font-bold text-slate-800">
            {isAr ? 'إخفاء علامة "صُنع بـ سيرتي" (Pro)' : 'Hide "Made with Siraty" badge (Pro)'}
          </span>
          <input
            type="checkbox"
            checked={page.hide_watermark}
            onChange={(e) => {
              if (e.target.checked && user?.plan !== 'pro') return;
              onChange({ hide_watermark: e.target.checked });
            }}
            disabled={user?.plan !== 'pro'}
            className="h-4 w-4 accent-emerald-600"
          />
        </label>
      </div>
    </div>
  );
};
