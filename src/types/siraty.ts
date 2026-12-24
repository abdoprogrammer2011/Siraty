export type Locale = 'ar' | 'en';
export type LanguageMode = 'ar' | 'en' | 'bilingual';
export type PageMode = 'bio' | 'cv' | 'both';
export type PageType = 'personal' | 'store';
export type UserRole = 'user' | 'admin';
export type ButtonStyle = 'rounded' | 'pill' | 'sharp' | 'brutal';
export type CardStyle = 'solid' | 'outline' | 'soft' | 'glass';
export type FontFamilyId = 'cairo' | 'tajawal' | 'ibm' | 'inter' | 'grotesk';

export type BgPattern = 'none' | 'dots' | 'grid' | 'waves' | 'glow';
export type AvatarShape = 'circle' | 'squircle' | 'square' | 'ring';
export type HeaderLayout = 'centered' | 'split';
export type CoverStyle = 'strip' | 'gradient' | 'solid' | 'image' | 'none';
export type ButtonShadow = 'none' | 'soft' | 'glow' | 'hard';
export type LinkMotion = 'none' | 'lift' | 'scale';
export type SpacingScale = 'compact' | 'normal' | 'relaxed';
export type TextScale = 'sm' | 'md' | 'lg';
export type SocialBarStyle = 'hidden' | 'above' | 'below';

export interface DesignConfig {
  bg_pattern: BgPattern;
  avatar_shape: AvatarShape;
  avatar_glow: boolean;
  header_layout: HeaderLayout;
  cover_style: CoverStyle;
  button_shadow: ButtonShadow;
  link_motion: LinkMotion;
  spacing: SpacingScale;
  text_scale: TextScale;
  social_bar: SocialBarStyle;
  card_radius: 'sm' | 'md' | 'lg' | 'xl';
  default_link_view?: 'bio' | 'portfolio';
  custom_bg?: string | null;
  show_verified_badge?: boolean;
}

export const DEFAULT_DESIGN_CONFIG: DesignConfig = {
  bg_pattern: 'dots',
  avatar_shape: 'circle',
  avatar_glow: true,
  header_layout: 'centered',
  cover_style: 'gradient',
  button_shadow: 'soft',
  link_motion: 'lift',
  spacing: 'normal',
  text_scale: 'md',
  social_bar: 'above',
  card_radius: 'lg',
  default_link_view: 'bio',
  custom_bg: null,
  show_verified_badge: true,
};

export type LinkPlatform =
  | 'whatsapp'
  | 'instagram'
  | 'tiktok'
  | 'facebook'
  | 'linkedin'
  | 'x'
  | 'youtube'
  | 'github'
  | 'behance'
  | 'maps'
  | 'instapay'
  | 'vodafone_cash'
  | 'telegram'
  | 'website'
  | 'email'
  | 'phone';

export interface ProfileLink {
  id: string;
  platform: LinkPlatform;
  label: string;
  subtitle?: string;
  url: string;
  enabled: boolean;
  highlight?: boolean;
  clicks?: number;
}

export interface LocalizedProfileContent {
  display_name?: string;
  headline?: string;
  bio?: string;
  location?: string;
  availability?: string;
  whatsappCta?: string;
  links?: Record<string, { label?: string; subtitle?: string }>;
  experiences?: Record<string, { role?: string; company?: string; period?: string; description?: string }>;
  projects?: Record<string, { title?: string; description?: string }>;
  education?: Record<string, { degree?: string; school?: string }>;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  period: string;
  description: string;
}

export interface EducationItem {
  id: string;
  degree: string;
  school: string;
  period: string;
}

export interface LanguageItem {
  id: string;
  name: string;
  level: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  url: string;
  image_url?: string;
  tags: string[];
}

export interface CertificationItem {
  id: string;
  title: string;
  issuer: string;
  year: string;
}

export interface SiratyPage {
  id: string;
  user_id: string;
  username: string;
  page_type?: PageType;
  mode: PageMode;
  locale: Locale;
  is_published: boolean;
  hide_watermark: boolean;
  language_mode?: LanguageMode;
  default_locale?: Locale;
  noindex?: boolean;
  maintenance?: boolean;
  maintenance_message?: string;
  nfc_destination?: 'bio' | 'cv' | 'whatsapp' | 'office';
  nfc_destination_url?: string;

  // Admin moderation
  is_banned?: boolean;
  ban_reason?: string | null;
  banned_at?: string | null;

  display_name: string;
  headline: string;
  bio: string;
  location: string;
  avatar_url: string;
  cover_url?: string;
  availability: string;
  translations?: Partial<Record<Locale, LocalizedProfileContent>>;

  email: string;
  phone: string;
  whatsapp: string;
  website: string;
  instapay: string;
  vodafone_cash: string;

  links: ProfileLink[];
  experiences: ExperienceItem[];
  education: EducationItem[];
  skills: string[];
  languages: LanguageItem[];
  projects: ProjectItem[];
  certifications: CertificationItem[];

  theme_id: string;
  accent_color?: string | null;
  font_family: FontFamilyId;
  button_style: ButtonStyle;
  card_style: CardStyle;
  design_config?: Partial<DesignConfig>;

  views_count: number;
  clicks_count: number;
  created_at: string;
  updated_at: string;
}

export interface UserAccount {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_verified?: boolean;
  email_verified_at?: string | null;
  plan: 'free' | 'pro';
  pro_lifetime?: boolean;
  pro_expires_at?: string | null;
  referred_by_code?: string | null;
  preferred_locale: Locale;
  ai_parses_used: number;
  created_at?: string;
}

export interface ReferralCode {
  id: string;
  code: string;
  created_by_admin_id?: string | null;
  bound_user_id?: string | null;
  bound_email?: string | null;
  grant_plan: 'pro';
  is_lifetime: boolean;
  is_used: boolean;
  used_by_user_id?: string | null;
  used_at?: string | null;
  notes?: string | null;
  created_at: string;
}

export interface UpgradeRequestRecord {
  id: string;
  user_id: string;
  plan_cycle: 'monthly' | 'annual';
  payment_method: 'instapay' | 'vodafone_cash' | 'card';
  reference_number: string;
  amount_egp: number;
  status: 'pending' | 'approved' | 'rejected';
  notes?: string | null;
  receipt_path?: string | null;
  idempotency_key?: string | null;
  created_at: string;
  user_email?: string;
  user_name?: string;
}

export interface AbuseReportRecord {
  id: string;
  page_id: string;
  reason: string;
  details?: string | null;
  reporter_email?: string | null;
  status: 'pending' | 'reviewing' | 'resolved' | 'dismissed';
  created_at: string;
  page_username?: string;
  page_owner_id?: string;
}

export interface LeadRecord {
  id: string;
  page_id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  message: string;
  status: 'new' | 'contacted' | 'archived';
  created_at: string;
}

export type StoreProductType = 'physical' | 'digital';
export type StorePaymentMethod = 'cash_on_delivery' | 'instapay' | 'vodafone_cash';
export type StoreOrderStatus =
  | 'new'
  | 'awaiting_payment'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'completed'
  | 'cancelled';

export interface StoreProduct {
  id: string;
  page_id: string;
  name: string;
  section_name: string;
  description: string;
  product_type: StoreProductType;
  price: number;
  image_url: string;
  is_active: boolean;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface StoreOrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  product_type: StoreProductType;
  quantity: number;
  unit_price: number;
  line_total: number;
  created_at: string;
}

export interface StoreOrder {
  id: string;
  order_number: number;
  page_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  shipping_address: string;
  customer_note: string;
  payment_method: StorePaymentMethod;
  status: StoreOrderStatus;
  total_amount: number;
  receipt_uploaded_at: string | null;
  created_at: string;
  updated_at: string;
  items: StoreOrderItem[];
}

export interface NewStoreOrder {
  page_id: string;
  items: Array<{ product_id: string; quantity: number }>;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  shipping_address: string;
  customer_note: string;
  payment_method: StorePaymentMethod;
  honeypot?: string;
}

export interface PageEventSummary {
  day: string;
  views: number;
  clicks: number;
}

export interface ThemeConfig {
  id: string;
  nameAr: string;
  nameEn: string;
  isPro: boolean;
  isDark: boolean;
  pageBg: string;
  cardBg: string;
  cardBorder: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentText: string;
  chipBg: string;
  chipText: string;
  linkBg: string;
  linkText: string;
  linkBorder: string;
  linkHover: string;
  canvasBgStart: string;
  canvasBgEnd: string;
  canvasCardBg: string;
  canvasTextPrimary: string;
  canvasTextSecondary: string;
  canvasAccent: string;
  canvasBorder: string;
  swatch: string;
}

export function resolveDesignConfig(cfg?: Partial<DesignConfig>): DesignConfig {
  return { ...DEFAULT_DESIGN_CONFIG, ...(cfg || {}) };
}
