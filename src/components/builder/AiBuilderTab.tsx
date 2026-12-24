import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, FileUp, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import { PageMode, SiratyPage } from '../../types/siraty';
import { useI18n } from '../../lib/i18n';
import { parseCvWithAI, readFileTextIfPlain } from '../../lib/aiParser';
import { useAuth } from '../../contexts/AuthContext';

interface AiBuilderTabProps {
  page: SiratyPage;
  onApply: (updates: Partial<SiratyPage>) => void;
  onBeforeAi?: () => void;
}

const SAMPLE_AR_CV = `مصطفى عادل
مصمم جرافيك ومدير تسويق رقمي
القاهرة، مصر
mostafa.adel@gmail.com
01098765432
linkedin.com/in/mostafa-adel
behance.net/mostafa-adel
instagram.com/mostafa.studio

نبذة:
مصمم جرافيك ومسوق رقمي بخبرة 5 سنوات في بناء الهويات البصرية وإدارة الحملات الإعلانية لبراندات الأزياء والمطاعم في مصر والخليج.

الخبرات:
مصمم هوية أول | Creative Nile Agency | 2022 - الآن
قيادة تصميم الهويات البصرية وحملات السوشيال ميديا لأكثر من 20 عميل.
أخصائي تسويق رقمي | Digital Hub Egypt | 2020 - 2022
إدارة إعلانات Meta وTikTok وتحقيق عائد ROAS يتجاوز 4x.

المهارات:
Figma, Photoshop, Illustrator, Branding, Meta Ads, Content Strategy, UI/UX

التعليم:
بكالوريوس فنون تطبيقية | جامعة حلوان | 2016 - 2020

المشاريع:
هوية كافيه نيل: تصميم لوجو وتغليف ومنيو QR متكامل.
حملة متجر روز: حملة إطلاق حققت 1200 طلب خلال أول شهر.`;

const SAMPLE_EN_CV = `Nour El-Din Mansour
Full-Stack Software Engineer
Alexandria, Egypt
nour.mansour@devmail.com
+20 101 555 8899
github.com/nourmansour
linkedin.com/in/nourmansour

Summary:
Product-focused engineer specializing in React, TypeScript, Node.js, and Supabase with 4+ years building bilingual SaaS web applications across MENA.

Experience:
Software Engineer | FinFlow Egypt | 2022 - Present
Built merchant analytics dashboards and real-time payout workflows serving 10,000+ SMBs.
Frontend Developer | SmartApps Studio | 2020 - 2022
Delivered responsive Arabic RTL and English web apps using React and Tailwind CSS.

Skills:
React, TypeScript, Next.js, Node.js, Supabase, PostgreSQL, Tailwind CSS, Docker

Education:
B.Sc. Computer Engineering | Alexandria University | 2016 - 2020

Projects:
Siraty Bio & CV: Bilingual SaaS builder with QR code and WhatsApp card generation.
ClinicFlow: Appointment booking platform with automated WhatsApp reminders.`;

const MAX_CV_FILE_BYTES = 5 * 1024 * 1024;
const MAX_CV_TEXT_LENGTH = 30_000;

export const AiBuilderTab: React.FC<AiBuilderTabProps> = ({ page, onApply, onBeforeAi }) => {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const { user } = useAuth();
  const freeTrialUsed = user?.plan !== 'pro' && (user?.ai_parses_used ?? 0) >= 1;

  const [cvText, setCvText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [targetMode, setTargetMode] = useState<PageMode>(page.mode);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [pendingUpdates, setPendingUpdates] = useState<Partial<SiratyPage> | null>(null);
  const [fillingTranslation, setFillingTranslation] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    if (picked.size > MAX_CV_FILE_BYTES) {
      setFile(null);
      setError(
        isAr
          ? 'حجم الملف يجب ألا يتجاوز 5 ميجابايت.'
          : 'The file must be 5 MB or smaller.'
      );
      e.target.value = '';
      return;
    }
    setFile(picked);
    setError(null);
    const plain = await readFileTextIfPlain(picked);
    if (plain) setCvText(plain);
  };

  const fillMissingTranslations = async () => {
    if (!cvText.trim() && !file) {
      setError(isAr ? 'أضف النص أو الملف أولًا.' : 'Add the source text or file first.');
      return;
    }
    setFillingTranslation(true);
    setError(null);
    try {
      const targetLocale = page.default_locale === 'ar' ? 'en' : 'ar';
      const parsed = await parseCvWithAI({ text: cvText, file, targetLocale, existingPage: page });
      const current = page.translations?.[targetLocale] || {};
      if (!current.display_name) current.display_name = parsed.display_name;
      if (!current.headline) current.headline = parsed.headline;
      if (!current.bio) current.bio = parsed.bio;
      if (!current.location) current.location = parsed.location;
      onApply({ translations: { ...page.translations, [targetLocale]: current } });
      setResultMsg(isAr ? 'تمت تعبئة النصوص الناقصة فقط.' : 'Missing translation fields filled only.');
    } catch (err) {
      setError(err instanceof Error ? err.message : (isAr ? 'تعذر تعبئة الترجمة.' : 'Could not fill translation.'));
    } finally {
      setFillingTranslation(false);
    }
  };

  const handleGenerate = async () => {
    if (freeTrialUsed) {
      setError(isAr ? 'تم استخدام تجربة الـ CV المجانية. ترقية الحساب تتيح المزيد.' : 'Your free CV trial has been used. Upgrade for more AI analyses.');
      return;
    }
    onBeforeAi?.();
    setError(null);
    setResultMsg(null);
    if (!cvText.trim() && !file) {
      setError(
        isAr
          ? 'ارفع ملف CV أو الصق نص سيرتك الذاتية / البورتفوليو الأول.'
          : 'Please upload a CV/Portfolio file or paste your text first.'
      );
      return;
    }
    if (cvText.length > MAX_CV_TEXT_LENGTH) {
      setError(
        isAr
          ? 'نص السيرة الذاتية يجب ألا يتجاوز 30,000 حرف.'
          : 'CV text must be 30,000 characters or fewer.'
      );
      return;
    }

    setParsing(true);
    try {
      const parsed = await parseCvWithAI({
        text: cvText,
        file,
        targetLocale: page.locale,
        existingPage: page,
      });

      const updates: Partial<SiratyPage> = {
        mode: targetMode,
        display_name: parsed.display_name || page.display_name,
        headline: parsed.headline || page.headline,
        bio: parsed.bio || page.bio,
        location: parsed.location || page.location,
        availability: parsed.availability || page.availability,
        email: parsed.email || page.email,
        phone: parsed.phone || page.phone,
        whatsapp: parsed.whatsapp || page.whatsapp,
        website: parsed.website || page.website,
      };

      if (parsed.links && parsed.links.length > 0) updates.links = parsed.links;
      if (parsed.experiences && parsed.experiences.length > 0) updates.experiences = parsed.experiences;
      if (parsed.education && parsed.education.length > 0) updates.education = parsed.education;
      if (parsed.skills && parsed.skills.length > 0) updates.skills = parsed.skills;
      if (parsed.languages && parsed.languages.length > 0) updates.languages = parsed.languages;
      if (parsed.projects && parsed.projects.length > 0) updates.projects = parsed.projects;
      if (parsed.certifications && parsed.certifications.length > 0) updates.certifications = parsed.certifications;

      setPendingUpdates(updates);
      setResultMsg(isAr ? 'تم تجهيز النتائج. راجعها قبل التطبيق.' : 'Extraction ready. Review it before applying.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'حدث خطأ أثناء التحليل' : 'Failed to parse CV');
    } finally {
      setParsing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 text-[11px] font-bold text-slate-600">
        <span className="rounded-lg bg-white px-2 py-2 text-center text-slate-900 shadow-sm">1 · {isAr ? 'المصدر' : 'Source'}</span>
        <span className="px-2 py-2 text-center">2 · {isAr ? 'مراجعة' : 'Diff'}</span>
        <span className="px-2 py-2 text-center">3 · {isAr ? 'تطبيق' : 'Apply'}</span>
      </div>
      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              {isAr ? 'ارفع الـ CV أو البورتفوليو والـ AI يبنيلك الصفحة' : 'Upload CV or Portfolio — AI Builds Your Page'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {isAr
                ? 'ارفع ملف (PDF / TXT / MD) أو الصق بياناتك أو رابط/نص LinkedIn وهنحولها تلقائيًا لصفحة Bio أو CV جاهزة للمشاركة.'
                : 'Upload a PDF/TXT/MD file or paste your resume/portfolio text to auto-fill links, experience, skills, and projects.'}
            </p>
          </div>
          {(page.language_mode ?? 'ar') === 'bilingual' && (
            <button
              type="button"
              onClick={() => void fillMissingTranslations()}
              disabled={fillingTranslation}
              className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 text-xs font-bold text-emerald-800 disabled:opacity-60"
            >
              {fillingTranslation ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {isAr ? 'تعبئة الترجمات الناقصة فقط' : 'Fill missing translations only'}
            </button>
          )}
        </div>
        <p className="mt-3 rounded-lg border border-emerald-200 bg-white/70 px-3 py-2 text-[11px] font-semibold text-emerald-900">
          {user?.plan === 'pro'
            ? (isAr ? 'اشتراكك يشمل التحليل بالذكاء الاصطناعي.' : 'Your subscription includes AI analysis.')
            : freeTrialUsed
              ? (isAr ? 'تم استخدام تجربة الـ CV المجانية.' : 'Your free CV trial has been used.')
              : (isAr ? 'لديك تجربة واحدة مجانية لتحليل CV بالذكاء الاصطناعي.' : 'You have one free AI CV analysis trial.')}
        </p>
      </div>

      {/* Desired Page Mode */}
      <div>
        <label className="mb-2 block text-xs font-bold text-slate-700">
          {isAr ? 'عايز تبني إيه؟' : 'What do you want to build?'}
        </label>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          {(
            [
              ['bio', isAr ? 'Bio Link' : 'Bio Link'],
              ['cv', isAr ? 'CV / بورتفوليو' : 'CV / Portfolio'],
              ['both', isAr ? 'الاتنين معًا' : 'Both'],
            ] as Array<[PageMode, string]>
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => setTargetMode(m)}
              className={`h-9 rounded-lg text-xs font-bold transition-colors ${
                targetMode === m
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* File Upload Dropzone */}
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-start transition-colors hover:border-emerald-500 hover:bg-emerald-50/40">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700"><FileUp className="h-5 w-5" aria-hidden="true" /></span>
        <span className="min-w-0">
        <span className="block truncate text-xs font-bold text-slate-800">
          {file
            ? file.name
            : isAr
            ? 'اضغط لاختيار ملف CV أو Portfolio (PDF / TXT / MD)'
            : 'Click to upload CV or Portfolio (PDF / TXT / MD)'}
        </span>
        <span className="mt-0.5 block text-[11px] text-slate-500">
          {isAr ? 'تُحلَّل ملفات PDF تلقائيًا لاستخراج بياناتك.' : 'PDF files are analyzed automatically to extract your details.'}
        </span>
        </span>
        <input type="file" accept=".pdf,.txt,.md,.json,.csv" onChange={handleFileChange} className="sr-only" />
      </label>

      {/* Paste CV text */}
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="ai-cv-text" className="text-xs font-bold text-slate-700">
            {isAr ? 'أو الصق نص سيرتك الذاتية / البورتفوليو' : 'Or paste your CV / Portfolio text'}
          </label>
          <button
            type="button"
            onClick={() => setCvText(isAr ? SAMPLE_AR_CV : SAMPLE_EN_CV)}
            className="text-xs font-bold text-emerald-700 hover:underline"
          >
            {isAr ? 'جرّب بمثال جاهز' : 'Try sample CV'}
          </button>
        </div>
        <textarea
          id="ai-cv-text"
          rows={9}
          value={cvText}
          onChange={(e) => setCvText(e.target.value)}
          placeholder={
            isAr
              ? 'الاسم، المسمى الوظيفي، رقم الواتساب، الإيميل، الخبرات، المهارات، المشاريع...'
              : 'Name, headline, email, WhatsApp, LinkedIn, experience, skills, projects...'
          }
          className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
        />
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {resultMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{resultMsg}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleGenerate}
        disabled={parsing || freeTrialUsed}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-extrabold text-white shadow-md hover:bg-emerald-700 disabled:opacity-60 transition-colors"
      >
        {parsing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{isAr ? 'جاري التحليل وبناء الصفحة...' : 'Analyzing & building page...'}</span>
          </>
        ) : (
          <>
            <Wand2 className="h-4 w-4" aria-hidden="true" />
            <span>{isAr ? 'ابنِ صفحتي بالذكاء الاصطناعي' : 'Build My Page with AI'}</span>
          </>
        )}
      </button>
      {pendingUpdates && (
        <div className="modal-viewport-overlay fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60" role="presentation">
          <section role="dialog" aria-modal="true" dir={isAr ? 'rtl' : 'ltr'} className="modal-viewport-panel w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{isAr ? 'راجع البيانات المستخرجة' : 'Review extracted data'}</h2>
                <p className="mt-1 text-xs text-slate-500">{isAr ? 'لن تتغير الصفحة حتى تؤكد التطبيق.' : 'The page will not change until you confirm.'}</p>
              </div>
              <button type="button" onClick={() => setPendingUpdates(null)} className="rounded-full p-2 hover:bg-slate-100" aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            <dl className="mt-4 grid gap-2 text-xs">
              {[
                ['display_name', isAr ? 'الاسم' : 'Name'],
                ['headline', isAr ? 'المسمى' : 'Headline'],
                ['bio', isAr ? 'نبذة' : 'Bio'],
                ['location', isAr ? 'الموقع' : 'Location'],
                ['email', isAr ? 'البريد' : 'Email'],
                ['phone', isAr ? 'الهاتف' : 'Phone'],
                ['links', isAr ? 'روابط متصلة' : 'Links'],
                ['experiences', isAr ? 'الخبرات' : 'Experience'],
                ['education', isAr ? 'التعليم' : 'Education'],
                ['projects', isAr ? 'المشاريع' : 'Projects'],
                ['skills', isAr ? 'المهارات' : 'Skills'],
                ['certifications', isAr ? 'الشهادات' : 'Certifications'],
              ].map(([key, label]) => (
                <div key={key} className="grid grid-cols-[90px_minmax(0,1fr)] gap-2 rounded-lg border border-slate-200 p-2">
                  <dt className="font-bold text-slate-600">{label}</dt>
                  <dd className="break-words text-slate-900">
                    {Array.isArray(pendingUpdates[key as keyof SiratyPage])
                      ? (() => {
                          const items = pendingUpdates[key as keyof SiratyPage] as unknown[];
                          return items.length
                            ? items.map((item) => {
                                if (typeof item === 'string') return item;
                                if (item && typeof item === 'object') {
                                  const record = item as Record<string, unknown>;
                                  return record.name || record.title || record.role || record.degree || record.label || record.platform || '—';
                                }
                                return '—';
                              }).join('، ')
                            : '—';
                        })()
                      : String(pendingUpdates[key as keyof SiratyPage] ?? '') || '—'}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setPendingUpdates(null)} className="min-h-11 flex-1 rounded-xl border border-slate-300 text-sm font-bold">{isAr ? 'إلغاء' : 'Cancel'}</button>
              <button type="button" onClick={() => {
                onApply(pendingUpdates);
                setPendingUpdates(null);
                setResultMsg(isAr ? 'تم تطبيق البيانات المستخرجة.' : 'Extracted data applied.');
              }} className="min-h-11 flex-1 rounded-xl bg-emerald-700 text-sm font-bold text-white">{isAr ? 'تطبيق' : 'Apply'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
