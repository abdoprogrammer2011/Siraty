import { supabase } from './supabase';

export interface GoogleWalletPassResponse {
  saveUrl: string;
  expiresAt: string;
  avatarFallback?: boolean;
  logoFallback?: boolean;
  message?: string;
}

export interface GoogleWalletSyncResponse {
  updated: true;
  avatarFallback?: boolean;
  logoFallback?: boolean;
  message?: string;
}

export interface GoogleWalletSettings {
  walletBgColor: string;
  walletShowAvatar: boolean;
  walletShowHeroImage: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const walletErrorMessage = async (error: unknown, fallback: string) => {
  if (!isRecord(error) || !(error.context instanceof Response)) return fallback;
  try {
    const body: unknown = await error.context.clone().json();
    if (!isRecord(body) || typeof body.error !== 'string') return fallback;
    const details = [body.error];
    if (typeof body.step === 'string') details.push(`step: ${body.step}`);
    if (typeof body.googleStatus === 'number') details.push(`Google ${body.googleStatus}`);
    if (typeof body.googleMessage === 'string') details.push(body.googleMessage);
    return details.join(' — ');
  } catch {
    return fallback;
  }
};

export async function createGoogleWalletSaveLink(
  pageId: string,
  settings: GoogleWalletSettings,
): Promise<GoogleWalletPassResponse> {
  if (!supabase) throw new Error('تعذر تجهيز بطاقة المحفظة حاليًا');
  const { data, error } = await supabase.functions.invoke('google-wallet-pass', {
    body: { pageId, action: 'create', ...settings },
  });
  if (error) throw new Error(await walletErrorMessage(error, 'تعذر تجهيز بطاقة المحفظة حاليًا'));
  const result: unknown = data;
  if (!isRecord(result) || typeof result.saveUrl !== 'string' || typeof result.expiresAt !== 'string') {
    throw new Error('تعذر فتح بطاقة المحفظة حاليًا');
  }
  if (!/^https:\/\/pay\.google\.com\/gp\/v\/save\/[A-Za-z0-9._~-]+$/.test(result.saveUrl)) {
    throw new Error('تعذر فتح بطاقة المحفظة حاليًا');
  }
  return {
    saveUrl: result.saveUrl,
    expiresAt: result.expiresAt,
    ...(result.avatarFallback === true ? { avatarFallback: true } : {}),
    ...(result.logoFallback === true ? { logoFallback: true } : {}),
    ...(typeof result.message === 'string' ? { message: result.message } : {}),
  };
}

export async function syncGoogleWalletPass(
  pageId: string,
  settings: GoogleWalletSettings,
): Promise<GoogleWalletSyncResponse> {
  if (!supabase) throw new Error('تعذر تجهيز بطاقة المحفظة حاليًا');
  const { data, error } = await supabase.functions.invoke('google-wallet-pass', {
    body: { pageId, action: 'patch', ...settings },
  });
  if (error) throw new Error(await walletErrorMessage(error, 'تعذر تحديث بطاقة Google Wallet حاليًا'));
  const result: unknown = data;
  if (!isRecord(result) || result.updated !== true) {
    throw new Error('تعذر تحديث بطاقة Google Wallet حاليًا');
  }
  return {
    updated: true,
    ...(result.avatarFallback === true ? { avatarFallback: true } : {}),
    ...(result.logoFallback === true ? { logoFallback: true } : {}),
    ...(typeof result.message === 'string' ? { message: result.message } : {}),
  };
}
