import React, { createContext, useContext, useEffect, useState } from 'react';
import { Locale } from '../types/siraty';

const TRANSLATIONS = {
  ar: {
    brand: 'سيرتي',
    brandEn: 'Siraty',
    tagline: 'رابط بايو، CV، وبورتفوليو بالذكاء الاصطناعي',
    navFeatures: 'المميزات',
    navTemplates: 'النماذج',
    navPricing: 'الأسعار',
    navDashboard: 'لوحة التحكم',
    navSignIn: 'تسجيل الدخول',
    navStartFree: 'ابدأ مجانًا',
    supabaseDemo: 'استكشف المنصة',
    supabaseConnected: 'متصل',
    connectSupabase: 'اتصال الحساب',

    heroBadge: 'منصة مصرية وعربية • عربي + English',
    heroTitle1: 'صفحة واحدة تجمع',
    heroTitleHighlight: 'لينكاتك و CV وبورتفوليوك',
    heroTitle2: 'بالذكاء الاصطناعي',
    heroSubtitle:
      'اختار صفحة Bio Link أو سيرة ذاتية كاملة، ارفع ملف الـ CV والذكاء الاصطناعي يبنيلك موقعك في ثوانٍ، وخُد رابط مميز + QR Code + صورة واتساب جاهزة للشير.',
    heroCtaPrimary: 'اصنع صفحتك الآن مجانًا',
    heroCtaSecondary: 'شاهد أمثلة حية',
    heroProof: 'يدعم واتساب • InstaPay • Vodafone Cash • طباعة PDF',

    modeBio: 'Bio Link',
    modeCv: 'CV / بورتفوليو',
    modeBoth: 'الاتنين معًا',

    featuresTitle: 'كل اللي محتاجه عشان تبان محترف وتقفل عملاء أسرع',
    featuresSubtitle: 'مصممة خصيصًا للسوق المصري والعربي مع دعم كامل للغة الإنجليزية.',
    feat1Title: 'AI يحوّل الـ CV لموقع فورًا',
    feat1Desc: 'ارفع الـ PDF أو انسخ نص سيرتك الذاتية أو البورتفوليو، والـ AI يرتب خبراتك ومهاراتك وروابطك في ثوانٍ.',
    feat2Title: 'روابط بايو مصرية جاهزة',
    feat2Desc: 'اختصارات جاهزة لواتساب، InstaPay، فودافون كاش، لوكيشن Google Maps، وكل منصات السوشيال ميديا.',
    feat3Title: 'صورة واتساب جاهزة للشير',
    feat3Desc: 'حوّل صفحتك لكارت مربع أو ستوري واتساب (1080×1920) فيه صورتك والـ QR Code والرابط بجودة عالية.',
    feat4Title: 'QR Code وملف vCard',
    feat4Desc: 'حمّل QR Code للطباعة على كروت الشغل، وزر حفظ جهة الاتصال مباشرة على موبايل العميل.',
    feat5Title: 'ثيمات وتصميمات احترافية',
    feat5Desc: '8 تصميمات مصممة بعناية بالعربي والإنجليزي، مع تحكم في الخطوط وأشكال الأزرار والألوان.',
    feat6Title: 'كل صفحاتك في مكان واحد',
    feat6Desc: 'احفظ صفحاتك وشاركها، وتابع زياراتها من لوحة تحكم واحدة.',

    showcaseTitle: 'صفحات حقيقية اتعملت بـ سيرتي',
    showcaseSubtitle: 'اضغط على أي مثال لتجربة الصفحة العامة والتبديل بين البايو والسيرة الذاتية.',
    viewPage: 'افتح الصفحة',

    pricingTitle: 'باقات بسيطة تناسب الجميع',
    pricingSubtitle: 'ابدأ مجانًا واطور لباقة Pro وقت ما تحب بـ InstaPay أو Vodafone Cash.',
    monthly: 'شهري',
    annual: 'سنوي (وفر 26%)',
    planFree: 'مجانية',
    planFreePrice: '0 ج.م',
    planPro: 'سيرتي Pro',
    planProMonthly: '79 ج.م',
    planProAnnual: '699 ج.م',
    perMonth: '/ شهريًا',
    perYear: '/ سنويًا',
    popularBadge: 'الأكثر اختيارًا',
    startFreeBtn: 'ابدأ مجانًا',
    upgradeProBtn: 'اطلب ترقية Pro',

    freeFeatures: [
      'صفحة واحدة (Bio أو CV)',
      '4 ثيمات أساسية جذابة',
      'رابط مميز + QR Code PNG',
      'كارت واتساب أساسي',
      'تحليل AI مجاني (تجربة)',
    ],
    proFeatures: [
      'حتى 5 صفحات مختلفة (Bio + CV)',
      'كل الثيمات والتصميمات البريميوم',
      'إزالة علامة "صُنع بـ سيرتي"',
      'تحويل AI غير محدود للـ CV والبورتفوليو',
      'إحصائيات متقدمة للزيارات والضغطات',
      'كروت واتساب ستوري وبطاقة بيزنس بجودة 4K',
    ],

    footerNote: '© 2026 سيرتي (Siraty). صُنع بحب للمبدعين والمحترفين في مصر والعالم العربي.',

    // Auth
    authTitleSignIn: 'تسجيل الدخول إلى سيرتي',
    authTitleSignUp: 'أنشئ حسابك في سيرتي',
    authSubtitle: 'احفظ صفحاتك، تابع الزيارات، وشارك رابطك في ثوانٍ.',
    emailLabel: 'البريد الإلكتروني',
    passwordLabel: 'كلمة المرور',
    fullNameLabel: 'الاسم الكامل',
    signInBtn: 'دخول',
    signUpBtn: 'إنشاء حساب',
    switchToSignUp: 'معندكش حساب؟ سجّل الآن',
    switchToSignIn: 'عندك حساب بالفعل؟ سجّل دخول',
    demoInstantBtn: 'جرّب فورًا بدون تسجيل (وضع المعاينة)',
    signOut: 'تسجيل الخروج',

    // Dashboard
    dashTitle: 'لوحة التحكم',
    dashWelcome: 'أهلاً بك',
    newPageBtn: 'صفحة جديدة',
    totalViews: 'إجمالي الزيارات',
    totalClicks: 'إجمالي الضغطات',
    clickRate: 'معدل التفاعل',
    totalPages: 'عدد الصفحات',
    yourPages: 'صفحاتك',
    editBtn: 'تعديل',
    shareBtn: 'مشاركة وQR',
    duplicateBtn: 'نسخ',
    deleteBtn: 'حذف',
    copyLink: 'نسخ الرابط',
    copied: 'تم النسخ!',
    published: 'منشور',
    draft: 'مسودة',
    analyticsTitle: 'أداء آخر 7 أيام',
    viewsLabel: 'زيارات',
    clicksLabel: 'ضغطات',
    planLabel: 'الباقة الحالية',
    freePlanTag: 'مجانية',
    proPlanTag: 'Pro',

    // Builder
    builderBack: 'رجوع',
    saveBtn: 'حفظ التغييرات',
    saving: 'جاري الحفظ...',
    saved: 'تم الحفظ',
    tabAi: 'الذكاء الاصطناعي',
    tabInfo: 'البيانات والنوع',
    tabLinks: 'الروابط',
    tabCv: 'السيرة والمشاريع',
    tabDesign: 'التصميم',
    tabShare: 'المشاركة وQR',
    previewMobile: 'موبايل',
    previewDesktop: 'كمبيوتر',
    editorTab: 'التحرير',
    previewTab: 'المعاينة',

    // Public Page
    saveContact: 'احفظ جهة الاتصال',
    printCv: 'طباعة / PDF',
    shareCard: 'مشاركة الكارت',
    madeWith: 'صُنع بـ سيرتي Siraty',
    notFoundTitle: 'الصفحة غير موجودة',
    notFoundDesc: 'تأكد من الرابط أو أنشئ صفحتك الخاصة الآن مجانًا.',
    backHome: 'العودة للرئيسية',
  },
  en: {
    brand: 'Siraty',
    brandEn: 'سيرتي',
    tagline: 'AI-Powered Bio Link, CV & Portfolio Builder',
    navFeatures: 'Features',
    navTemplates: 'Showcase',
    navPricing: 'Pricing',
    navDashboard: 'Dashboard',
    navSignIn: 'Sign In',
    navStartFree: 'Start Free',
    supabaseDemo: 'Explore Platform',
    supabaseConnected: 'Connected',
    connectSupabase: 'Account Connection',

    heroBadge: 'Built for Egypt & MENA • Arabic + English',
    heroTitle1: 'One sleek link for your',
    heroTitleHighlight: 'Bio, CV & Portfolio',
    heroTitle2: 'powered by AI',
    heroSubtitle:
      'Choose a Bio Link or full CV/Portfolio page, upload your resume and let AI build your site in seconds. Get a custom link, scannable QR code, and a ready-to-share WhatsApp card image.',
    heroCtaPrimary: 'Create Your Page Free',
    heroCtaSecondary: 'View Live Examples',
    heroProof: 'WhatsApp • InstaPay • Vodafone Cash • PDF Export',

    modeBio: 'Bio Link',
    modeCv: 'CV / Portfolio',
    modeBoth: 'Both (Hybrid)',

    featuresTitle: 'Everything you need to stand out and win clients faster',
    featuresSubtitle: 'Crafted for both Arabic RTL and crisp English LTR experiences.',
    feat1Title: 'AI Turns Any CV Into a Site',
    feat1Desc: 'Upload a PDF/TXT resume or paste your portfolio text — AI extracts roles, skills, projects, and links automatically.',
    feat2Title: 'Egypt-Ready Bio Shortcuts',
    feat2Desc: 'Built-in presets for WhatsApp, InstaPay, Vodafone Cash, Google Maps, and every social platform.',
    feat3Title: 'WhatsApp Share Card Image',
    feat3Desc: 'Generate square chat cards, vertical WhatsApp Status images (1080×1920), or landscape business cards with QR inside.',
    feat4Title: 'QR Code & vCard Download',
    feat4Desc: 'Export high-res PNG/SVG QR codes for print and let visitors save your contact straight to their phone.',
    feat5Title: 'Curated Themes & Fonts',
    feat5Desc: '8 handcrafted themes with bilingual typography, customizable button shapes, card styles, and accent colors.',
    feat6Title: 'Your pages, all in one place',
    feat6Desc: 'Keep your pages together, share them easily, and track visits from one dashboard.',

    showcaseTitle: 'Real pages built with Siraty',
    showcaseSubtitle: 'Click any profile below to explore the live public view and Bio/CV switcher.',
    viewPage: 'Open Page',

    pricingTitle: 'Simple, transparent pricing',
    pricingSubtitle: 'Start free and upgrade anytime via InstaPay, Vodafone Cash, or card.',
    monthly: 'Monthly',
    annual: 'Annual (Save 26%)',
    planFree: 'Free',
    planFreePrice: '$0',
    planPro: 'Siraty Pro',
    planProMonthly: '$4',
    planProAnnual: '$29',
    perMonth: '/ month',
    perYear: '/ year',
    popularBadge: 'Most Popular',
    startFreeBtn: 'Start Free',
    upgradeProBtn: 'Request Pro Upgrade',

    freeFeatures: [
      '1 page (Bio or CV)',
      '4 core designer themes',
      'Custom link + QR Code PNG',
      'Basic WhatsApp share card',
      'AI CV parsing trial',
    ],
    proFeatures: [
      'Up to 5 pages (Bio + CV)',
      'All premium themes & fonts',
      'Remove "Made with Siraty" badge',
      'Unlimited AI CV & Portfolio parsing',
      'Detailed view & click analytics',
      'HD Story & Business WhatsApp cards',
    ],

    footerNote: '© 2026 Siraty (سيرتي). Built for creators & professionals across Egypt and MENA.',

    // Auth
    authTitleSignIn: 'Sign in to Siraty',
    authTitleSignUp: 'Create your Siraty account',
    authSubtitle: 'Save your pages, track analytics, and share anywhere in seconds.',
    emailLabel: 'Email Address',
    passwordLabel: 'Password',
    fullNameLabel: 'Full Name',
    signInBtn: 'Sign In',
    signUpBtn: 'Create Account',
    switchToSignUp: "Don't have an account? Sign up",
    switchToSignIn: 'Already have an account? Sign in',
    demoInstantBtn: 'Try Instantly Without Login (Preview Mode)',
    signOut: 'Sign Out',

    // Dashboard
    dashTitle: 'Dashboard',
    dashWelcome: 'Welcome back',
    newPageBtn: 'New Page',
    totalViews: 'Total Views',
    totalClicks: 'Total Clicks',
    clickRate: 'Click Rate',
    totalPages: 'Pages',
    yourPages: 'Your Pages',
    editBtn: 'Edit',
    shareBtn: 'Share & QR',
    duplicateBtn: 'Duplicate',
    deleteBtn: 'Delete',
    copyLink: 'Copy Link',
    copied: 'Copied!',
    published: 'Published',
    draft: 'Draft',
    analyticsTitle: 'Last 7 Days Performance',
    viewsLabel: 'Views',
    clicksLabel: 'Clicks',
    planLabel: 'Current Plan',
    freePlanTag: 'Free',
    proPlanTag: 'Pro',

    // Builder
    builderBack: 'Back',
    saveBtn: 'Save Changes',
    saving: 'Saving...',
    saved: 'Saved',
    tabAi: 'AI Builder',
    tabInfo: 'Info & Mode',
    tabLinks: 'Links',
    tabCv: 'CV & Projects',
    tabDesign: 'Design',
    tabShare: 'Share & QR',
    previewMobile: 'Mobile',
    previewDesktop: 'Desktop',
    editorTab: 'Editor',
    previewTab: 'Preview',

    // Public Page
    saveContact: 'Save Contact',
    printCv: 'Print / PDF',
    shareCard: 'Share Card',
    madeWith: 'Made with Siraty سيرتي',
    notFoundTitle: 'Page not found',
    notFoundDesc: 'Check the URL or create your own Siraty page for free.',
    backHome: 'Back Home',
  },
} as const;

export type TranslationDict = (typeof TRANSLATIONS)['ar'];

interface I18nContextValue {
  locale: Locale;
  isRTL: boolean;
  setLocale: (loc: Locale) => void;
  toggleLocale: () => void;
  t: TranslationDict;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const STORAGE_KEY = 'siraty_locale';

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'en' ? 'en' : 'ar';
  });

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem(STORAGE_KEY, locale);
  }, [locale]);

  const setLocale = (loc: Locale) => setLocaleState(loc);
  const toggleLocale = () => setLocaleState((prev) => (prev === 'ar' ? 'en' : 'ar'));

  const value: I18nContextValue = {
    locale,
    isRTL: locale === 'ar',
    setLocale,
    toggleLocale,
    t: TRANSLATIONS[locale] as unknown as TranslationDict,
  };

  return React.createElement(I18nContext.Provider, { value }, children);
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
