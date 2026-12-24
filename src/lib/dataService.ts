import { SAMPLE_PROFILES, createEmptyPage } from '../data/sampleProfiles';
import { readLocalAccounts, writeLocalAccounts } from '../contexts/AuthContext';
import {
  AbuseReportRecord,
  LeadRecord,
  Locale,
  PageEventSummary,
  PageType,
  ReferralCode,
  NewStoreOrder,
  StoreOrder,
  StoreOrderStatus,
  StoreProduct,
  SiratyPage,
  UpgradeRequestRecord,
  UserAccount,
} from '../types/siraty';
import { isSupabaseConfigured, supabase } from './supabase';

const LOCAL_PAGES_KEY = 'siraty_pages_v1';
const LOCAL_EVENTS_KEY = 'siraty_events_v1';
const LOCAL_REFERRALS_KEY = 'siraty_referrals_v1';
const LOCAL_UPGRADES_KEY = 'siraty_upgrades_v1';
const LOCAL_WALLET_SETTINGS_KEY = 'siraty_wallet_settings_v1';
const LOCAL_STORE_PRODUCTS_KEY = 'siraty_store_products_v1';
const LOCAL_STORE_ORDERS_KEY = 'siraty_store_orders_v1';
const LOCAL_STORE_RECEIPTS_KEY = 'siraty_store_receipts_v1';
const walletSyncFingerprints = new Map<string, string>();
const DEFAULT_WALLET_SETTINGS = {
  walletBgColor: '#020617',
  walletShowAvatar: true,
  walletShowHeroImage: false,
};

export interface WalletPassSettings {
  walletBgColor: string;
  walletShowAvatar: boolean;
  walletShowHeroImage: boolean;
}

export function getWalletPassSettings(pageId: string): WalletPassSettings {
  try {
    const raw = localStorage.getItem(LOCAL_WALLET_SETTINGS_KEY);
    if (!raw) return DEFAULT_WALLET_SETTINGS;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_WALLET_SETTINGS;
    const saved = (parsed as Record<string, unknown>)[pageId];
    if (typeof saved !== 'object' || saved === null) return DEFAULT_WALLET_SETTINGS;
    const settings = saved as Record<string, unknown>;
    return {
      walletBgColor: typeof settings.walletBgColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(settings.walletBgColor)
        ? settings.walletBgColor.toUpperCase()
        : DEFAULT_WALLET_SETTINGS.walletBgColor,
      walletShowAvatar: typeof settings.walletShowAvatar === 'boolean'
        ? settings.walletShowAvatar
        : DEFAULT_WALLET_SETTINGS.walletShowAvatar,
      walletShowHeroImage: typeof settings.walletShowHeroImage === 'boolean'
        ? settings.walletShowHeroImage
        : DEFAULT_WALLET_SETTINGS.walletShowHeroImage,
    };
  } catch {
    return DEFAULT_WALLET_SETTINGS;
  }
}

export function saveWalletPassSettings(pageId: string, settings: WalletPassSettings): void {
  if (
    !/^#[0-9a-fA-F]{6}$/.test(settings.walletBgColor) ||
    typeof settings.walletShowAvatar !== 'boolean' ||
    typeof settings.walletShowHeroImage !== 'boolean'
  ) {
    throw new Error('Invalid Google Wallet settings');
  }
  try {
    const raw = localStorage.getItem(LOCAL_WALLET_SETTINGS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    const saved = typeof parsed === 'object' && parsed !== null
      ? parsed as Record<string, unknown>
      : {};
    localStorage.setItem(LOCAL_WALLET_SETTINGS_KEY, JSON.stringify({
      ...saved,
      [pageId]: { ...settings, walletBgColor: settings.walletBgColor.toUpperCase() },
    }));
  } catch {
    throw new Error('Could not save Google Wallet settings');
  }
}

const walletFingerprint = (page: SiratyPage, settings: WalletPassSettings) => JSON.stringify({
  username: page.username,
  display_name: page.display_name,
  headline: page.headline,
  location: page.location,
  instapay: page.instapay,
  avatar_url: settings.walletShowAvatar ? page.avatar_url : '',
  is_published: page.is_published,
  is_banned: page.is_banned,
  noindex: page.noindex,
  maintenance: page.maintenance,
  walletBgColor: settings.walletBgColor.toUpperCase(),
  walletShowAvatar: settings.walletShowAvatar,
  walletShowHeroImage: settings.walletShowAvatar && settings.walletShowHeroImage,
});

export function markWalletPassSynced(page: SiratyPage, settings: WalletPassSettings): void {
  walletSyncFingerprints.set(page.id, walletFingerprint(page, settings));
}

export async function syncWalletPassForPage(
  page: SiratyPage,
  settings: WalletPassSettings = getWalletPassSettings(page.id),
) {
  if (!page.is_published || page.is_banned || page.noindex || page.maintenance) return null;
  const fingerprint = walletFingerprint(page, settings);
  if (walletSyncFingerprints.get(page.id) === fingerprint) return null;
  walletSyncFingerprints.set(page.id, fingerprint);
  try {
    const { syncGoogleWalletPass } = await import('./googleWallet');
    return await syncGoogleWalletPass(page.id, settings);
  } catch (error) {
    if (walletSyncFingerprints.get(page.id) === fingerprint) walletSyncFingerprints.delete(page.id);
    throw error;
  }
}

interface LocalEvent {
  page_id: string;
  event_type: 'view' | 'click' | 'whatsapp' | 'vcard' | 'qr_download' | 'card_download';
  target_id?: string;
  created_at: string;
}

function readLocalPages(): SiratyPage[] {
  try {
    const raw = localStorage.getItem(LOCAL_PAGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalPages(pages: SiratyPage[]) {
  localStorage.setItem(LOCAL_PAGES_KEY, JSON.stringify(pages));
}

function readLocalStoreProducts(): StoreProduct[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(LOCAL_STORE_PRODUCTS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed as StoreProduct[] : [];
  } catch {
    return [];
  }
}

function writeLocalStoreProducts(products: StoreProduct[]) {
  localStorage.setItem(LOCAL_STORE_PRODUCTS_KEY, JSON.stringify(products));
}

function readLocalStoreOrders(): StoreOrder[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(LOCAL_STORE_ORDERS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed as StoreOrder[] : [];
  } catch {
    return [];
  }
}

function writeLocalStoreOrders(orders: StoreOrder[]) {
  localStorage.setItem(LOCAL_STORE_ORDERS_KEY, JSON.stringify(orders));
}

function ensureLocalPagesSeeded(): SiratyPage[] {
  let pages = readLocalPages();
  if (pages.length === 0) {
    pages = SAMPLE_PROFILES.map((sp, i) => ({
      ...sp,
      id: `local-seed-${i + 1}`,
      user_id: i === 0 ? 'local-demo-user' : i === 1 ? 'local-user-salma' : 'local-user-karim',
    }));
    writeLocalPages(pages);
  }
  return pages;
}

function readLocalEvents(): LocalEvent[] {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalEvents(events: LocalEvent[]) {
  localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(events.slice(-500)));
}

function readLocalReferrals(): ReferralCode[] {
  try {
    const raw = localStorage.getItem(LOCAL_REFERRALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalReferrals(list: ReferralCode[]) {
  localStorage.setItem(LOCAL_REFERRALS_KEY, JSON.stringify(list));
}

function readLocalUpgrades(): UpgradeRequestRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_UPGRADES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalUpgrades(list: UpgradeRequestRecord[]) {
  localStorage.setItem(LOCAL_UPGRADES_KEY, JSON.stringify(list));
}

export async function listUserPages(userId: string, locale: Locale): Promise<SiratyPage[]> {
  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('siraty_pages')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) throw error;
    return (data as SiratyPage[]) ?? [];
  }

  let pages = ensureLocalPagesSeeded().filter((p) => p.user_id === userId);
  if (pages.length === 0) {
    const starter: SiratyPage = {
      ...SAMPLE_PROFILES[0],
      id: `local-${userId}-1`,
      user_id: userId,
      username: `user-${userId.slice(-5).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`,
      locale,
      hide_watermark: false,
      updated_at: new Date().toISOString(),
    };
    const all = ensureLocalPagesSeeded();
    writeLocalPages([starter, ...all]);
    pages = [starter];
  }
  return pages.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export async function listOwnerLeads(userId: string, pageIds: string[]): Promise<LeadRecord[]> {
  const ownedPages = await listUserPages(userId, 'ar');
  const ownedPageIds = new Set(ownedPages.map((page) => page.id));
  const authorizedIds = pageIds.filter((pageId) => ownedPageIds.has(pageId));
  if (!authorizedIds.length) return [];
  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('leads')
      .select('id, page_id, name, email, phone, message, status, created_at')
      .in('page_id', authorizedIds)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as LeadRecord[]) ?? [];
  }
  const raw = localStorage.getItem('siraty_leads_v1');
  if (!raw) return [];
  const parsed: LeadRecord[] = JSON.parse(raw);
  return parsed.filter((lead) => authorizedIds.includes(lead.page_id));
}

export async function updateOwnerLeadStatus(
  userId: string,
  leadId: string,
  pageIds: string[],
  status: LeadRecord['status']
): Promise<void> {
  const ownedPages = await listUserPages(userId, 'ar');
  const authorizedIds = pageIds.filter((pageId) => ownedPages.some((page) => page.id === pageId));
  if (supabase && isSupabaseConfigured) {
    const { error } = await supabase.from('leads').update({ status }).eq('id', leadId).in('page_id', authorizedIds);
    if (error) throw error;
    return;
  }
  const raw = localStorage.getItem('siraty_leads_v1');
  if (!raw) return;
  const leads: LeadRecord[] = JSON.parse(raw);
  localStorage.setItem(
    'siraty_leads_v1',
    JSON.stringify(leads.map((lead) => lead.id === leadId && authorizedIds.includes(lead.page_id) ? { ...lead, status } : lead))
  );
}

export async function getPageById(pageId: string, ownerUserId?: string): Promise<SiratyPage | null> {
  if (supabase && isSupabaseConfigured) {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session?.user) {
      throw new Error('AUTH_REQUIRED');
    }
    const activeUserId = ownerUserId || sessionData.session.user.id;
    const { data, error } = await supabase
      .from('siraty_pages')
      .select('*')
      .eq('id', pageId)
      .eq('user_id', activeUserId)
      .maybeSingle();
    if (error) throw error;
    return (data as SiratyPage) ?? null;
  }

  if (!ownerUserId) throw new Error('AUTH_REQUIRED');
  const local = ensureLocalPagesSeeded().find((p) => p.id === pageId && p.user_id === ownerUserId);
  if (local) return local;
  return SAMPLE_PROFILES.find((p) => p.id === pageId) ?? null;
}

export async function getPublicPageByUsername(username: string): Promise<SiratyPage | null> {
  const clean = username.trim().toLowerCase();

  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('siraty_pages')
      .select('*')
      .eq('username', clean)
      .eq('is_published', true)
      .limit(2);
    if (error) throw error;
    if (!data || data.length === 0) return null;
    if (data.length > 1) throw new Error('Multiple public pages use this address');
    return data[0] as SiratyPage;
  }

  const local = ensureLocalPagesSeeded().find((p) => p.username.toLowerCase() === clean && p.is_published);
  if (local) return local;

  return SAMPLE_PROFILES.find((p) => p.username.toLowerCase() === clean && p.is_published) ?? null;
}

export async function listStoreProducts(pageId: string, includeInactive = false): Promise<StoreProduct[]> {
  if (supabase && isSupabaseConfigured) {
    let query = supabase
      .from('store_products')
      .select('*')
      .eq('page_id', pageId)
      .order('position')
      .order('created_at');
    if (!includeInactive) query = query.eq('is_active', true);
    const { data, error } = await query;
    if (error) throw error;
    return (data as StoreProduct[]) ?? [];
  }

  return readLocalStoreProducts()
    .filter((product) => product.page_id === pageId && (includeInactive || product.is_active))
    .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
}

export async function saveStoreProduct(
  userId: string,
  product: Omit<StoreProduct, 'id' | 'created_at' | 'updated_at'> & Partial<Pick<StoreProduct, 'id'>>
): Promise<StoreProduct> {
  const name = product.name.trim();
  const sectionName = product.section_name.trim();
  const description = product.description.trim();
  const imageUrl = product.image_url.trim();
  if (
    !name || name.length > 120 || !sectionName || sectionName.length > 80 ||
    description.length > 2000 || !Number.isFinite(product.price) ||
    product.price < 0 || product.price > 99_999_999.99 ||
    !Number.isInteger(product.position) || product.position < 0 ||
    (product.product_type !== 'physical' && product.product_type !== 'digital') ||
    (imageUrl && !/^https:\/\//i.test(imageUrl))
  ) {
    throw new Error('Invalid product details');
  }

  const ownedPage = await getPageById(product.page_id, userId);
  if (!ownedPage || ownedPage.page_type !== 'store') throw new Error('Store page not found');
  const now = new Date().toISOString();
  const row: StoreProduct = {
    ...product,
    id: product.id || crypto.randomUUID(),
    name,
    section_name: sectionName,
    description,
    image_url: imageUrl,
    created_at: now,
    updated_at: now,
  };

  if (supabase && isSupabaseConfigured) {
    const query = product.id
      ? (() => {
          const { id: _id, created_at: _createdAt, ...updates } = row;
          return supabase.from('store_products').update(updates).eq('id', product.id).eq('page_id', product.page_id);
        })()
      : supabase.from('store_products').insert(row);
    const { data, error } = await query.select().single();
    if (error) throw error;
    return data as StoreProduct;
  }

  const products = readLocalStoreProducts();
  const index = products.findIndex((item) => item.id === row.id && item.page_id === row.page_id);
  if (index >= 0) products[index] = { ...row, created_at: products[index].created_at };
  else products.unshift(row);
  writeLocalStoreProducts(products);
  return row;
}

export async function deleteStoreProduct(userId: string, product: StoreProduct): Promise<void> {
  const ownedPage = await getPageById(product.page_id, userId);
  if (!ownedPage || ownedPage.page_type !== 'store') throw new Error('Store page not found');

  if (supabase && isSupabaseConfigured) {
    const { error } = await supabase
      .from('store_products')
      .delete()
      .eq('id', product.id)
      .eq('page_id', product.page_id);
    if (error) throw error;
    return;
  }

  writeLocalStoreProducts(readLocalStoreProducts().filter((item) => item.id !== product.id));
}

export async function checkUsernameAvailable(username: string, excludePageId?: string): Promise<boolean> {
  const clean = username.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(clean)) return false;

  const reserved = ['auth', 'login', 'signup', 'dashboard', 'builder', 'admin', 'redeem', 'settings', 'pricing', 'templates', 'api'];
  if (reserved.includes(clean)) return false;

  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase.rpc('is_username_available', {
      p_username: clean,
      p_exclude_page_id: excludePageId ?? null,
    });
    if (error) throw error;
    if (typeof data !== 'boolean') throw new Error('Username availability check returned an invalid response');
    return data;
  }

  const allLocal = ensureLocalPagesSeeded();
  return !allLocal.some((p) => p.username.toLowerCase() === clean && p.id !== excludePageId);
}

export async function createNewPage(
  userId: string,
  locale: Locale,
  pageType: PageType = 'personal'
): Promise<SiratyPage> {
  const draft = createEmptyPage(userId, locale, undefined, pageType);

  if (supabase && isSupabaseConfigured) {
    const { id: _id, views_count: _v, clicks_count: _c, created_at: _cr, updated_at: _up, ...insertable } = draft;
    const { data, error } = await supabase.from('siraty_pages').insert(insertable).select().single();
    if (error) throw error;
    return data as SiratyPage;
  }

  const pages = ensureLocalPagesSeeded();
  pages.unshift(draft);
  writeLocalPages(pages);
  return draft;
}

export async function savePage(page: SiratyPage): Promise<SiratyPage> {
  const cleanPage: SiratyPage = {
    ...page,
    username: page.username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, ''),
    updated_at: new Date().toISOString(),
  };

  if (supabase && isSupabaseConfigured) {
    const { data: authData, error: authErrorSession } = await supabase.auth.getUser();
    if (authErrorSession || !authData.user) {
      throw new Error('Authentication required. Please sign in again.');
    }
    const { data: ownedPage, error: ownerError } = await supabase
      .from('siraty_pages')
      .select('id,user_id')
      .eq('id', cleanPage.id)
      .maybeSingle();
    if (ownerError) throw new Error(ownerError.message || 'Could not verify page ownership');
    if (!ownedPage || ownedPage.user_id !== authData.user.id) {
      throw new Error('You do not have permission to edit this page.');
    }
    if (cleanPage.is_published) {
      const { data: authUser, error: authError } = await supabase.auth.getUser();
      if (authError || !authUser.user?.email_confirmed_at) {
        throw new Error('Email verification is required before publishing');
      }
    }
    const { data, error } = await supabase
      .from('siraty_pages')
      .update({
        username: cleanPage.username,
        page_type: cleanPage.page_type ?? 'personal',
        mode: cleanPage.mode,
        locale: cleanPage.locale,
        is_published: cleanPage.is_published,
        hide_watermark: cleanPage.hide_watermark,
        language_mode: cleanPage.language_mode ?? 'ar',
        default_locale: cleanPage.default_locale ?? cleanPage.locale,
        noindex: cleanPage.noindex ?? false,
        translations: cleanPage.translations ?? {},
        maintenance: cleanPage.maintenance ?? false,
        maintenance_message: cleanPage.maintenance_message ?? '',
        nfc_destination: cleanPage.nfc_destination ?? 'bio',
        nfc_destination_url: cleanPage.nfc_destination_url ?? '',
        display_name: cleanPage.display_name,
        headline: cleanPage.headline,
        bio: cleanPage.bio,
        location: cleanPage.location,
        avatar_url: cleanPage.avatar_url,
        cover_url: cleanPage.cover_url || '',
        availability: cleanPage.availability,
        email: cleanPage.email,
        phone: cleanPage.phone,
        whatsapp: cleanPage.whatsapp,
        website: cleanPage.website,
        instapay: cleanPage.instapay,
        vodafone_cash: cleanPage.vodafone_cash,
        links: cleanPage.links,
        experiences: cleanPage.experiences,
        education: cleanPage.education,
        skills: cleanPage.skills,
        languages: cleanPage.languages,
        projects: cleanPage.projects,
        certifications: cleanPage.certifications,
        theme_id: cleanPage.theme_id,
        accent_color: cleanPage.accent_color ?? null,
        font_family: cleanPage.font_family,
        button_style: cleanPage.button_style,
        card_style: cleanPage.card_style,
        design_config: cleanPage.design_config ?? {},
      })
      .eq('id', cleanPage.id)
      .select()
      .single();

    if (error) {
      if (error.code === '42501') {
        throw new Error('Permission denied: this page is not owned by the active account.');
      }
      throw error;
    }
    if (cleanPage.is_published) {
      void syncWalletPassForPage(data as SiratyPage).catch(() => undefined);
    }
    return data as SiratyPage;
  }

  const pages = ensureLocalPagesSeeded();
  const idx = pages.findIndex((p) => p.id === cleanPage.id);
  if (idx >= 0) pages[idx] = cleanPage;
  else pages.unshift(cleanPage);
  writeLocalPages(pages);
  return cleanPage;
}

export async function duplicatePage(page: SiratyPage, userId: string): Promise<SiratyPage> {
  const rand = Math.random().toString(36).slice(2, 6);
  const copyUsername = `${page.username.slice(0, 24)}-${rand}`;
  const clone: SiratyPage = {
    ...page,
    id: `page-${Date.now()}-${rand}`,
    user_id: userId,
    username: copyUsername,
    display_name: `${page.display_name} (${page.locale === 'ar' ? 'نسخة' : 'Copy'})`,
    is_banned: false,
    ban_reason: null,
    banned_at: null,
    views_count: 0,
    clicks_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (supabase && isSupabaseConfigured) {
    const { id: _id, created_at: _c, updated_at: _u, views_count: _v, clicks_count: _cl, ...insertable } = clone;
    const { data, error } = await supabase.from('siraty_pages').insert(insertable).select().single();
    if (error) throw error;
    return data as SiratyPage;
  }

  const pages = ensureLocalPagesSeeded();
  pages.unshift(clone);
  writeLocalPages(pages);
  return clone;
}

export async function deletePage(pageId: string): Promise<void> {
  if (supabase && isSupabaseConfigured) {
    const { error } = await supabase.from('siraty_pages').delete().eq('id', pageId);
    if (error) throw error;
    return;
  }

  const pages = ensureLocalPagesSeeded().filter((p) => p.id !== pageId);
  writeLocalPages(pages);
}

function parseCreatedStoreOrder(value: unknown): Pick<StoreOrder, 'id' | 'order_number' | 'total_amount' | 'status'> {
  if (typeof value !== 'object' || value === null) throw new Error('Order service returned an invalid response');
  const record = value as Record<string, unknown>;
  const id = record.id;
  const orderNumber = Number(record.order_number);
  const totalAmount = Number(record.total_amount);
  const status = record.status;
  if (
    typeof id !== 'string' ||
    !Number.isSafeInteger(orderNumber) ||
    !Number.isFinite(totalAmount) ||
    (status !== 'new' && status !== 'awaiting_payment')
  ) {
    throw new Error('Order service returned an invalid response');
  }
  return { id, order_number: orderNumber, total_amount: totalAmount, status };
}

export async function createStoreOrder(input: NewStoreOrder): Promise<Pick<StoreOrder, 'id' | 'order_number' | 'total_amount' | 'status'>> {
  if (
    !input.page_id ||
    !Array.isArray(input.items) ||
    input.items.length < 1 ||
    input.items.length > 20 ||
    input.customer_name.trim().length < 1 ||
    input.customer_name.trim().length > 100 ||
    input.customer_phone.trim().length < 7 ||
    input.customer_phone.trim().length > 30 ||
    input.customer_email.length > 254 ||
    input.shipping_address.length > 500 ||
    input.customer_note.length > 1000
  ) {
    throw new Error('راجع بيانات الطلب وحاول مرة أخرى.');
  }

  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase.rpc('create_store_order', {
      p_page_id: input.page_id,
      p_items: input.items,
      p_customer_name: input.customer_name.trim(),
      p_customer_phone: input.customer_phone.trim(),
      p_customer_email: input.customer_email.trim(),
      p_shipping_address: input.shipping_address.trim(),
      p_customer_note: input.customer_note.trim(),
      p_payment_method: input.payment_method,
      p_honeypot: input.honeypot || '',
    });
    if (error) throw new Error(error.message);
    return parseCreatedStoreOrder(data);
  }

  const page = ensureLocalPagesSeeded().find((item) => item.id === input.page_id);
  if (!page || page.page_type !== 'store' || !page.is_published || page.is_banned || page.maintenance) {
    throw new Error('المتجر غير متاح لاستقبال الطلبات.');
  }
  if (input.payment_method === 'instapay' && !page.instapay.trim()) {
    throw new Error('إنستاباي غير مضاف لهذا المتجر.');
  }
  if (input.payment_method === 'vodafone_cash' && !page.vodafone_cash.trim()) {
    throw new Error('فودافون كاش غير مضاف لهذا المتجر.');
  }

  const products = readLocalStoreProducts();
  const items = input.items.map(({ product_id, quantity }) => {
    const product = products.find((item) => item.id === product_id && item.page_id === page.id && item.is_active);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      throw new Error('أحد المنتجات لم يعد متاحًا أو أن كميته غير صحيحة.');
    }
    return {
      id: crypto.randomUUID(),
      order_id: '',
      product_id: product.id,
      product_name: product.name,
      product_type: product.product_type,
      quantity,
      unit_price: product.price,
      line_total: Math.round(product.price * quantity * 100) / 100,
      created_at: new Date().toISOString(),
    };
  });
  const hasPhysicalItem = items.some((item) => item.product_type === 'physical');
  if (hasPhysicalItem && !input.shipping_address.trim()) {
    throw new Error('أضف عنوان التوصيل للمنتجات المادية.');
  }

  const phoneDigits = input.customer_phone.replace(/\D/g, '');
  if (phoneDigits.length < 7) throw new Error('أدخل رقم هاتف صحيحًا.');
  const orders = readLocalStoreOrders();
  const recentOrders = orders.filter((order) =>
    order.page_id === page.id &&
    order.customer_phone.replace(/\D/g, '') === phoneDigits &&
    Date.now() - new Date(order.created_at).getTime() < 15 * 60 * 1000
  );
  if (recentOrders.length >= 5) throw new Error('وصلت للحد المؤقت للطلبات. حاول بعد قليل.');

  const totalAmount = Math.round(items.reduce((sum, item) => sum + item.line_total, 0) * 100) / 100;
  const orderId = crypto.randomUUID();
  const orderNumber = Math.max(0, ...orders.map((order) => order.order_number)) + 1;
  const now = new Date().toISOString();
  const order: StoreOrder = {
    id: orderId,
    order_number: orderNumber,
    page_id: page.id,
    customer_name: input.customer_name.trim(),
    customer_phone: input.customer_phone.trim(),
    customer_email: input.customer_email.trim(),
    shipping_address: input.shipping_address.trim(),
    customer_note: input.customer_note.trim(),
    payment_method: input.payment_method,
    status: input.payment_method === 'cash_on_delivery' ? 'new' : 'awaiting_payment',
    total_amount: totalAmount,
    receipt_uploaded_at: null,
    created_at: now,
    updated_at: now,
    items: items.map((item) => ({ ...item, order_id: orderId })),
  };
  writeLocalStoreOrders([order, ...orders]);
  return {
    id: order.id,
    order_number: order.order_number,
    total_amount: order.total_amount,
    status: order.status,
  };
}

export async function listOwnerStoreOrders(userId: string, pageIds: string[]): Promise<StoreOrder[]> {
  const ownedPages = await listUserPages(userId, 'ar');
  const ownedPageIds = new Set(ownedPages.filter((page) => page.page_type === 'store').map((page) => page.id));
  const authorizedIds = pageIds.filter((pageId) => ownedPageIds.has(pageId));
  if (!authorizedIds.length) return [];

  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('store_orders')
      .select('*, items:store_order_items(*)')
      .in('page_id', authorizedIds)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as StoreOrder[]) ?? [];
  }

  return readLocalStoreOrders()
    .filter((order) => authorizedIds.includes(order.page_id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function updateStoreOrderStatus(
  userId: string,
  orderId: string,
  status: StoreOrderStatus
): Promise<void> {
  const validStatuses: StoreOrderStatus[] = [
    'new', 'awaiting_payment', 'paid', 'processing', 'shipped', 'completed', 'cancelled',
  ];
  if (!validStatuses.includes(status)) throw new Error('حالة الطلب غير صالحة.');
  const pages = await listUserPages(userId, 'ar');
  const ownedStorePageIds = new Set(pages.filter((page) => page.page_type === 'store').map((page) => page.id));

  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('store_orders')
      .update({ status })
      .eq('id', orderId)
      .in('page_id', [...ownedStorePageIds])
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('لا تملك صلاحية تعديل هذا الطلب.');
    return;
  }

  const orders = readLocalStoreOrders();
  const order = orders.find((item) => item.id === orderId && ownedStorePageIds.has(item.page_id));
  if (!order) throw new Error('لا تملك صلاحية تعديل هذا الطلب.');
  writeLocalStoreOrders(orders.map((item) =>
    item.id === orderId ? { ...item, status, updated_at: new Date().toISOString() } : item
  ));
}

export async function uploadStoreOrderReceipt(orderId: string, file: File): Promise<void> {
  const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!allowedTypes.has(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error('ارفع صورة JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميجابايت.');
  }

  if (supabase && isSupabaseConfigured) {
    const { error: uploadError } = await supabase.storage
      .from('store-order-receipts')
      .upload(`${orderId}/receipt`, file, { upsert: false, contentType: file.type });
    if (uploadError) throw new Error(`تعذر رفع صورة التحويل: ${uploadError.message}`);
    const { data, error } = await supabase.rpc('mark_store_order_receipt_uploaded', { p_order_id: orderId });
    if (error) throw new Error(`تم رفع الصورة لكن تعذر ربطها بالطلب: ${error.message}`);
    if (data !== true) throw new Error('تم رفع الصورة لكن تعذر ربطها بالطلب.');
    return;
  }

  const order = readLocalStoreOrders().find((item) => item.id === orderId);
  if (!order || order.payment_method === 'cash_on_delivery' || order.status !== 'awaiting_payment') {
    throw new Error('الطلب غير موجود أو لا يحتاج إيصال تحويل.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة صورة التحويل.'));
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('صورة التحويل غير صالحة.'));
    };
    reader.readAsDataURL(file);
  });
  const receipts = JSON.parse(localStorage.getItem(LOCAL_STORE_RECEIPTS_KEY) || '{}') as Record<string, string>;
  localStorage.setItem(LOCAL_STORE_RECEIPTS_KEY, JSON.stringify({ ...receipts, [orderId]: dataUrl }));
  writeLocalStoreOrders(readLocalStoreOrders().map((item) =>
    item.id === orderId ? { ...item, receipt_uploaded_at: new Date().toISOString() } : item
  ));
}

export async function getStoreOrderReceiptUrl(userId: string, order: StoreOrder): Promise<string | null> {
  const pages = await listUserPages(userId, 'ar');
  if (!pages.some((page) => page.id === order.page_id && page.page_type === 'store')) {
    throw new Error('لا تملك صلاحية عرض إيصال هذا الطلب.');
  }
  if (!order.receipt_uploaded_at) return null;

  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase.storage
      .from('store-order-receipts')
      .createSignedUrl(`${order.id}/receipt`, 60);
    if (error) throw error;
    return data.signedUrl;
  }
  const receipts = JSON.parse(localStorage.getItem(LOCAL_STORE_RECEIPTS_KEY) || '{}') as Record<string, string>;
  return receipts[order.id] || null;
}

export async function recordPageEvent(
  pageId: string,
  eventType: 'view' | 'click' | 'whatsapp' | 'vcard' | 'qr_download' | 'card_download',
  targetId?: string
): Promise<void> {
  try {
    if (supabase && isSupabaseConfigured) {
      await supabase.rpc('record_page_event', {
        p_page_id: pageId,
        p_event_type: eventType,
        p_target_id: targetId ?? null,
        p_referrer: typeof document !== 'undefined' ? document.referrer || null : null,
      });
      return;
    }

    const events = readLocalEvents();
    events.push({
      page_id: pageId,
      event_type: eventType,
      target_id: targetId,
      created_at: new Date().toISOString(),
    });
    writeLocalEvents(events);

    const pages = ensureLocalPagesSeeded();
    const idx = pages.findIndex((p) => p.id === pageId);
    if (idx >= 0) {
      if (eventType === 'view') pages[idx].views_count += 1;
      if (eventType === 'click' || eventType === 'whatsapp') {
        pages[idx].clicks_count += 1;
        if (targetId) {
          pages[idx].links = pages[idx].links.map((l) =>
            l.id === targetId ? { ...l, clicks: (l.clicks ?? 0) + 1 } : l
          );
        }
      }
      writeLocalPages(pages);
    }
  } catch {
    return;
  }
}

export async function submitPublicLead(
  pageId: string,
  payload: { name: string; email?: string; phone?: string; message: string; idempotencyKey: string }
): Promise<void> {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Public lead submission requires Supabase configuration');
  }
  const { data: pageState, error: pageError } = await supabase
    .from('siraty_pages')
    .select('maintenance')
    .eq('id', pageId)
    .maybeSingle();
  if (pageError) throw pageError;
  if (pageState?.maintenance) throw new Error('Lead reception is temporarily paused');
  const { error } = await supabase.from('leads').insert({
    page_id: pageId,
    name: payload.name.trim().slice(0, 120),
    email: payload.email?.trim().slice(0, 254) || null,
    phone: payload.phone?.trim().slice(0, 32) || null,
    message: payload.message.trim().slice(0, 5000),
    honeypot: '',
    consent: true,
    idempotency_key: payload.idempotencyKey,
  });
  if (error) throw error;
}

export async function submitAbuseReport(
  pageId: string,
  payload: { reason: string; details?: string; reporterEmail?: string }
): Promise<void> {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Abuse reports require Supabase configuration');
  }
  const { error } = await supabase.from('abuse_reports').insert({
    page_id: pageId,
    reason: payload.reason.trim().slice(0, 160),
    details: payload.details?.trim().slice(0, 2000) || null,
    reporter_email: payload.reporterEmail?.trim().slice(0, 254) || null,
  });
  if (error) throw error;
}

export async function requestAccountErasure(): Promise<void> {
  if (!supabase || !isSupabaseConfigured) {
    throw new Error('Account erasure requires Supabase configuration');
  }
  const { data, error } = await supabase.rpc('request_account_erasure');
  if (error) throw error;
  if (!data?.ok) throw new Error('Account erasure could not be requested');
}

export async function get7DayAnalytics(pageIds: string[], locale: Locale): Promise<PageEventSummary[]> {
  const days: PageEventSummary[] = [];
  const formatter = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'short' });

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({ day: formatter.format(d), views: 0, clicks: 0 });
  }

  if (pageIds.length === 0) return days;

  if (supabase && isSupabaseConfigured) {
    const since = new Date();
    since.setDate(since.getDate() - 6);
    since.setHours(0, 0, 0, 0);

    const { data } = await supabase
      .from('page_events')
      .select('event_type, created_at')
      .in('page_id', pageIds)
      .gte('created_at', since.toISOString());

    if (data && data.length > 0) {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      for (const ev of data) {
        const evDate = new Date(ev.created_at);
        const diffDays = Math.floor(
          (todayStart.getTime() - new Date(evDate.getFullYear(), evDate.getMonth(), evDate.getDate()).getTime()) /
            86400000
        );
        const idx = 6 - diffDays;
        if (idx >= 0 && idx < 7) {
          if (ev.event_type === 'view') days[idx].views += 1;
          if (ev.event_type === 'click' || ev.event_type === 'whatsapp') days[idx].clicks += 1;
        }
      }
      return days;
    }
  }

  const localEvents = readLocalEvents().filter((e) => pageIds.includes(e.page_id));
  if (localEvents.length > 0) {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    for (const ev of localEvents) {
      const evDate = new Date(ev.created_at);
      const diffDays = Math.floor(
        (todayStart.getTime() - new Date(evDate.getFullYear(), evDate.getMonth(), evDate.getDate()).getTime()) /
          86400000
      );
      const idx = 6 - diffDays;
      if (idx >= 0 && idx < 7) {
        if (ev.event_type === 'view') days[idx].views += 1;
        if (ev.event_type === 'click' || ev.event_type === 'whatsapp') days[idx].clicks += 1;
      }
    }
    return days;
  }

  const demoViews = [18, 29, 24, 42, 37, 56, 48];
  const demoClicks = [7, 12, 9, 19, 15, 24, 21];
  return days.map((d, i) => ({ ...d, views: demoViews[i], clicks: demoClicks[i] }));
}

export async function submitUpgradeRequest(payload: {
  user_id: string;
  plan_cycle: 'monthly' | 'annual';
  payment_method: 'instapay' | 'vodafone_cash' | 'card';
  reference_number: string;
  amount_egp: number;
  receipt_path?: string;
  idempotency_key?: string;
  notes?: string;
}): Promise<{ ok: boolean; mode: 'supabase' | 'local' }> {
  if (supabase && isSupabaseConfigured) {
    const { error } = await supabase.from('upgrade_requests').insert(payload);
    if (error) throw error;
    return { ok: true, mode: 'supabase' };
  }

  const list = readLocalUpgrades();
  list.unshift({
    id: `upg-${Date.now()}`,
    ...payload,
    status: 'pending',
    created_at: new Date().toISOString(),
  });
  writeLocalUpgrades(list);
  return { ok: true, mode: 'local' };
}

export async function listUserUpgradeRequests(userId: string): Promise<UpgradeRequestRecord[]> {
  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('upgrade_requests')
      .select('id,user_id,plan_cycle,payment_method,reference_number,amount_egp,status,notes,receipt_path,idempotency_key,created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as UpgradeRequestRecord[]) ?? [];
  }
  return readLocalUpgrades().filter((request) => request.user_id === userId);
}

export async function uploadUpgradeReceipt(file: File, userId: string): Promise<string> {
  const allowedTypes: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'application/pdf': 'pdf',
  };
  if (!allowedTypes[file.type] || file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new Error('Choose a JPG, PNG, or PDF receipt no larger than 5 MB');
  }
  if (!supabase || !isSupabaseConfigured) throw new Error('Receipt upload is unavailable while offline');
  const path = `${userId}/${crypto.randomUUID()}.${allowedTypes[file.type]}`;
  const { error } = await supabase.storage.from('receipts').upload(path, file, {
    cacheControl: '300',
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;
  return path;
}

// ============================================================
// ADMIN APIs
// ============================================================

export async function adminListAllAccounts(): Promise<UserAccount[]> {
  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('accounts')
      .select('id, email, full_name, role, plan, pro_lifetime, pro_expires_at, referred_by_code, preferred_locale, ai_parses_used, created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as UserAccount[]) ?? [];
  }
  return readLocalAccounts();
}

export async function adminListAllPages(): Promise<SiratyPage[]> {
  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('siraty_pages')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as SiratyPage[]) ?? [];
  }
  return ensureLocalPagesSeeded();
}

export async function adminTogglePageBan(
  pageId: string,
  isBanned: boolean,
  banReason = ''
): Promise<SiratyPage | null> {
  const payload = {
    is_banned: isBanned,
    ban_reason: isBanned ? banReason.trim() || 'Violates platform guidelines' : null,
    banned_at: isBanned ? new Date().toISOString() : null,
  };

  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('siraty_pages')
      .update(payload)
      .eq('id', pageId)
      .select()
      .single();
    if (error) throw error;
    return data as SiratyPage;
  }

  const pages = ensureLocalPagesSeeded();
  const idx = pages.findIndex((p) => p.id === pageId);
  if (idx >= 0) {
    pages[idx] = { ...pages[idx], ...payload };
    writeLocalPages(pages);
    return pages[idx];
  }
  return null;
}

export async function adminUpdateAccount(
  accountId: string,
  patch: Partial<Pick<UserAccount, 'role' | 'plan' | 'pro_lifetime' | 'pro_expires_at'>>
): Promise<void> {
  if (supabase && isSupabaseConfigured) {
    const { error } = await supabase.from('accounts').update(patch).eq('id', accountId);
    if (error) throw error;
    return;
  }

  const list = readLocalAccounts();
  const idx = list.findIndex((a) => a.id === accountId);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...patch };
    writeLocalAccounts(list);
  }
}

export async function adminListUpgradeRequests(): Promise<UpgradeRequestRecord[]> {
  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('upgrade_requests')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as UpgradeRequestRecord[]) ?? [];
  }
  return readLocalUpgrades();
}

export async function adminGetReceiptUrl(path: string): Promise<string> {
  if (!supabase || !isSupabaseConfigured) throw new Error('Private receipt access is unavailable');
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}

export async function adminListAbuseReports(): Promise<AbuseReportRecord[]> {
  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('abuse_reports')
      .select('id, page_id, reason, details, reporter_email, status, created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as AbuseReportRecord[]) ?? [];
  }
  return [];
}

export async function adminUpdateAbuseReportStatus(
  reportId: string,
  status: AbuseReportRecord['status']
): Promise<void> {
  if (!supabase || !isSupabaseConfigured) throw new Error('Report moderation is unavailable');
  const { error } = await supabase.from('abuse_reports').update({ status }).eq('id', reportId);
  if (error) throw error;
}

export async function adminResolveUpgradeRequest(
  requestId: string,
  status: 'approved' | 'rejected',
  userId: string,
  planCycle: 'monthly' | 'annual'
): Promise<void> {
  if (supabase && isSupabaseConfigured) {
    const rpcName = status === 'approved' ? 'approve_upgrade_request' : 'reject_upgrade_request';
    const { data, error } = await supabase.rpc(rpcName, { p_request_id: requestId });
    if (error) throw error;
    if (!data?.ok) throw new Error(data?.code === 'REQUEST_NOT_PENDING' ? 'This request is no longer pending' : 'Upgrade decision failed');
    return;
  }

  const list = readLocalUpgrades();
  const idx = list.findIndex((r) => r.id === requestId);
  if (idx >= 0) {
    list[idx].status = status;
    writeLocalUpgrades(list);
  }
  if (status === 'approved') {
    const expires = new Date();
    expires.setDate(expires.getDate() + (planCycle === 'annual' ? 365 : 30));
    await adminUpdateAccount(userId, { plan: 'pro', pro_expires_at: expires.toISOString() });
  }
}

// ============================================================
// ADMIN REFERRAL CODES (Single-Use, Account-Bound, Lifetime Pro)
// ============================================================

function generateReferralCodeString(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rand = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `SIRATY-PRO-${rand(4)}-${rand(4)}`;
}

export async function adminListReferralCodes(): Promise<ReferralCode[]> {
  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('referral_codes')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as ReferralCode[]) ?? [];
  }
  return readLocalReferrals();
}

export async function adminCreateReferralCode(options: {
  adminId: string;
  boundUserId?: string;
  boundEmail?: string;
  notes?: string;
}): Promise<ReferralCode> {
  const code = generateReferralCodeString();
  const payload = {
    code,
    created_by_admin_id: options.adminId,
    bound_user_id: options.boundUserId?.trim() || null,
    bound_email: options.boundEmail?.trim().toLowerCase() || null,
    grant_plan: 'pro' as const,
    is_lifetime: true,
    is_used: false,
    notes: options.notes?.trim() || null,
  };

  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase.from('referral_codes').insert(payload).select().single();
    if (error) throw error;
    return data as ReferralCode;
  }

  const created: ReferralCode = {
    id: `ref-${Date.now()}`,
    ...payload,
    created_at: new Date().toISOString(),
  };
  const list = readLocalReferrals();
  list.unshift(created);
  writeLocalReferrals(list);
  return created;
}

export async function adminDeleteReferralCode(id: string): Promise<void> {
  if (supabase && isSupabaseConfigured) {
    const { error } = await supabase.from('referral_codes').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  writeLocalReferrals(readLocalReferrals().filter((r) => r.id !== id));
}

export interface RedeemResult {
  ok: boolean;
  error?: 'AUTH_REQUIRED' | 'CODE_NOT_FOUND' | 'CODE_ALREADY_USED' | 'CODE_BOUND_TO_OTHER_ACCOUNT' | string;
  code?: string;
}

export async function redeemReferralCode(code: string, user: UserAccount | null): Promise<RedeemResult> {
  if (!user) return { ok: false, error: 'AUTH_REQUIRED' };
  const clean = code.trim().toUpperCase();
  if (!clean) return { ok: false, error: 'CODE_NOT_FOUND' };

  if (supabase && isSupabaseConfigured) {
    const { data, error } = await supabase.rpc('redeem_referral_code', { p_code: clean });
    if (error) return { ok: false, error: error.message };
    return data as RedeemResult;
  }

  const list = readLocalReferrals();
  const idx = list.findIndex((r) => r.code.toUpperCase() === clean);
  if (idx < 0) return { ok: false, error: 'CODE_NOT_FOUND' };

  const ref = list[idx];
  if (ref.is_used) return { ok: false, error: 'CODE_ALREADY_USED' };
  if (ref.bound_user_id && ref.bound_user_id !== user.id) {
    return { ok: false, error: 'CODE_BOUND_TO_OTHER_ACCOUNT' };
  }
  if (ref.bound_email && ref.bound_email.toLowerCase() !== user.email.toLowerCase()) {
    return { ok: false, error: 'CODE_BOUND_TO_OTHER_ACCOUNT' };
  }

  // Permanently lock to this account ID and mark used
  list[idx] = {
    ...ref,
    is_used: true,
    used_by_user_id: user.id,
    bound_user_id: ref.bound_user_id || user.id,
    used_at: new Date().toISOString(),
  };
  writeLocalReferrals(list);

  // Grant lifetime Pro
  const accounts = readLocalAccounts();
  const aIdx = accounts.findIndex((a) => a.id === user.id);
  if (aIdx >= 0) {
    accounts[aIdx] = {
      ...accounts[aIdx],
      plan: 'pro',
      pro_lifetime: true,
      pro_expires_at: null,
      referred_by_code: ref.code,
    };
    writeLocalAccounts(accounts);
  }

  return { ok: true, code: ref.code };
}
