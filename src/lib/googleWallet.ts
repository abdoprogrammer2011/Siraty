import { supabase } from './supabase';

export interface GoogleWalletPassResponse {
  saveUrl: string;
  expiresAt: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export async function createGoogleWalletSaveLink(pageId: string): Promise<GoogleWalletPassResponse> {
  if (!supabase) throw new Error('تعذر تجهيز بطاقة المحفظة حاليًا');
  const { data, error } = await supabase.functions.invoke('google-wallet-pass', {
    body: { pageId, action: 'create' },
  });
  if (error) throw new Error('تعذر تجهيز بطاقة المحفظة حاليًا');
  const result: unknown = data;
  if (!isRecord(result) || typeof result.saveUrl !== 'string' || typeof result.expiresAt !== 'string') {
    throw new Error('تعذر فتح بطاقة المحفظة حاليًا');
  }
  if (!/^https:\/\/pay\.google\.com\/gp\/v\/save\/[A-Za-z0-9._~-]+$/.test(result.saveUrl)) {
    throw new Error('تعذر فتح بطاقة المحفظة حاليًا');
  }
  return { saveUrl: result.saveUrl, expiresAt: result.expiresAt };
}

export async function syncGoogleWalletPass(pageId: string): Promise<void> {
  if (!supabase) throw new Error('تعذر تجهيز بطاقة المحفظة حاليًا');
  const { data, error } = await supabase.functions.invoke('google-wallet-pass', {
    body: { pageId, action: 'patch' },
  });
  if (error) throw new Error('تعذر تحديث بطاقة Google Wallet حاليًا');
  const result: unknown = data;
  if (!isRecord(result) || result.updated !== true) {
    throw new Error('تعذر تحديث بطاقة Google Wallet حاليًا');
  }
}
